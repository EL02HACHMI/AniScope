import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  PROMPT_VERSION,
  cacheEvaluationPreview,
  editorialEvidenceFor,
  evaluateAnimeReviews,
  evaluationInputHash,
} from "../server/evaluation";
import { EVALUATION_CACHE_TTL, readEvaluationDraft } from "../server/evaluation-cache";
import { env } from "../server/config";
import { analyzeAnimeEvaluation, criterionKeys } from "../src/shared/evaluation";
import { positiveEvaluationReviews } from "./fixtures";

const { requestAI } = vi.hoisted(() => ({ requestAI: vi.fn() }));
vi.mock("../server/ai", () => ({ requestAI, aiConfigured: () => true }));

const text = "Believable relationships give the drama its emotional weight. We would recommend this to viewers who want character writing to carry the story.";
const reviews = positiveEvaluationReviews;
let directory: string;
const originalModel = env.AI_MODEL;

function draft() {
  return {
    summary: "The supplied reviews praise the character writing.",
    criteria: criterionKeys.map((key) => ({ key, score: null, evidence: [] })),
    take: { text, evidenceIds: [editorialEvidenceFor(reviews)[0].id] },
  };
}

function report() {
  return {
    generatedAt: new Date().toISOString(),
    promptVersion: PROMPT_VERSION,
    model: env.AI_MODEL,
    results: [{
      key: "anilist:preview-fixture",
      draft: draft(),
      suppliedReviews: reviews.map((review) => ({ id: review.id, text: review.text!.slice(0, 3000) })),
    }],
  };
}

beforeEach(async () => {
  const root = process.platform === "win32" ? join(tmpdir(), "opencode") : tmpdir();
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(join(root, "aniworth-evaluation-"));
  requestAI.mockReset();
});

afterEach(async () => {
  env.AI_MODEL = originalModel;
  vi.useRealTimers();
  await rm(directory, { recursive: true, force: true });
});

it("makes a verified CLI preview available on the canonical route without another AI call", async () => {
  await cacheEvaluationPreview(report(), "anilist:preview-fixture", reviews, directory);
  const result = await evaluateAnimeReviews("tenrai:canonical-fixture", reviews, {
    allowAI: true, cacheDirectory: directory,
  });
  expect(result).toEqual({
    ...analyzeAnimeEvaluation(reviews),
    editorialTake: { text, citedReviewIds: [reviews[0].id] },
  });
  expect(requestAI).not.toHaveBeenCalled();
});

it("persists a successful generation and reuses it for the same source inputs on another route", async () => {
  requestAI.mockResolvedValueOnce(draft());
  const first = await evaluateAnimeReviews("anilist:fresh-fixture", reviews, {
    allowAI: true, cacheDirectory: directory,
  });
  const second = await evaluateAnimeReviews("tenrai:fresh-fixture", reviews, {
    allowAI: true, cacheDirectory: directory,
  });
  expect(second).toEqual(first);
  expect(first.editorialTake?.text).toBe(text);
  expect(requestAI).toHaveBeenCalledTimes(1);
});

it("rejects stale or mismatched reports and unknown evidence instead of importing them", async () => {
  const changed = reviews.map((review, index) => index === 0 ? { ...review, text: review.text + " Updated." } : review);
  await expect(cacheEvaluationPreview(report(), "anilist:preview-fixture", changed, directory)).rejects.toThrow(/sample/);
  for (const invalid of [
    { ...report(), promptVersion: PROMPT_VERSION - 1 },
    { ...report(), model: "another-model" },
    { ...report(), results: [{ ...report().results[0], inputHash: "0".repeat(64) }] },
    { ...report(), generatedAt: new Date(Date.now() - EVALUATION_CACHE_TTL - 1).toISOString() },
    { ...report(), results: [{ ...report().results[0], draft: { ...draft(), take: { text, evidenceIds: ["unknown"] } } }] },
  ]) {
    await expect(cacheEvaluationPreview(invalid, "anilist:preview-fixture", reviews, directory)).rejects.toThrow();
  }
  expect(await readEvaluationDraft(evaluationInputHash(reviews), directory)).toBeNull();
  expect(requestAI).not.toHaveBeenCalled();
});

it("expires the shared cache without extending the original generation time on import", async () => {
  vi.useFakeTimers();
  const saved = report();
  await cacheEvaluationPreview(saved, "anilist:preview-fixture", reviews, directory);
  const hash = evaluationInputHash(reviews);
  expect(await readEvaluationDraft(hash, directory)).toEqual(draft());
  const options = { allowAI: true, cacheDirectory: directory };
  expect((await evaluateAnimeReviews("tenrai:expiry-fixture", reviews, options)).editorialTake?.text).toBe(text);
  vi.setSystemTime(Date.parse(saved.generatedAt) + EVALUATION_CACHE_TTL);
  expect(await readEvaluationDraft(hash, directory)).toBeNull();
  requestAI.mockRejectedValueOnce(new Error("TEST FIXTURE provider unavailable"));
  expect(await evaluateAnimeReviews("tenrai:expiry-fixture", reviews, options)).toEqual(analyzeAnimeEvaluation(reviews));
  expect(requestAI).toHaveBeenCalledTimes(1);
});

it("revalidates stored citations and falls back if an invalid file and the provider both fail", async () => {
  await cacheEvaluationPreview(report(), "anilist:preview-fixture", reviews, directory);
  const path = join(directory, evaluationInputHash(reviews) + ".json");
  const record = JSON.parse(await readFile(path, "utf8"));
  record.draft.take.evidenceIds = ["unknown"];
  await writeFile(path, JSON.stringify(record));
  requestAI.mockRejectedValueOnce(new Error("TEST FIXTURE provider unavailable"));
  const result = await evaluateAnimeReviews("tenrai:invalid-cache-fixture", reviews, {
    allowAI: true, cacheDirectory: directory,
  });
  expect(result).toEqual(analyzeAnimeEvaluation(reviews));
  expect(requestAI).toHaveBeenCalledTimes(1);
});

it("invalidates the shared cache when source text or the model changes", async () => {
  await cacheEvaluationPreview(report(), "anilist:preview-fixture", reviews, directory);
  const changed = reviews.map((review) => ({ ...review, text: review.text + " Updated." }));
  expect(await readEvaluationDraft(evaluationInputHash(changed), directory)).toBeNull();
  env.AI_MODEL = "another-model";
  expect(await readEvaluationDraft(evaluationInputHash(reviews), directory)).toBeNull();
});
