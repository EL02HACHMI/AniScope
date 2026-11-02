// Preview the AI evaluation and its editorial take for one or more anime.
// Usage: npx tsx scripts/preview-editorial-take.ts anilist:21 anilist:16498
import { writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { detail } from "../server/catalog.js";
import { env } from "../server/config.js";
import {
  PROMPT_VERSION,
  editorialEvidenceFor,
  evaluateAnimeReviews,
  type AIEvaluationDraft,
} from "../server/evaluation.js";
import { externalReviews } from "../server/review-sources.js";
import {
  evaluationSample,
  type AnimeEvaluation,
} from "../src/shared/evaluation.js";

const args = process.argv.slice(2);
const output = args.find((arg) => arg.startsWith("--output="))?.slice(9);
const interval = Number(
  args.find((arg) => arg.startsWith("--interval-ms="))?.slice(14) ?? 0,
);
const keys = args.filter(
  (arg) => !arg.startsWith("--output=") && !arg.startsWith("--interval-ms="),
);
if (
  !keys.length ||
  !Number.isInteger(interval) ||
  interval < 0 ||
  interval > 600000
) {
  console.error(
    "Usage: npm run editorial:preview -- <provider:id> [...] [--output=report.json] [--interval-ms=0..600000]",
  );
  process.exit(1);
}

const results: Array<{
  key: string;
  title: string;
  warnings: string[];
  evaluation: AnimeEvaluation;
  draft: AIEvaluationDraft | null;
  editorialEvidence: ReturnType<typeof editorialEvidenceFor>;
  suppliedReviews: Array<{ id: string; text: string; url: string | null }>;
}> = [];
const errors: Array<{ key: string; message: string }> = [];

// Sequential by design: requestAI shares one concurrency slot and daily budget.
for (const [index, key] of keys.entries()) {
  if (index > 0 && interval > 0) await setTimeout(interval);
  try {
    const anime = await detail(key);
    const reviews = await externalReviews(key, 1, "recent");
    const sample = evaluationSample(reviews.items, env.AI_MAX_REVIEWS);
    let draft: AIEvaluationDraft | null = null;
    const evaluation = await evaluateAnimeReviews(key, reviews.items, {
      allowAI: true,
      sourceFailed: reviews.warnings.length > 0,
      onDraft: (value) => {
        draft = value;
      },
    });
    results.push({
      key,
      title: anime.title,
      warnings: reviews.warnings,
      evaluation,
      draft,
      editorialEvidence: editorialEvidenceFor(sample),
      suppliedReviews: sample.map((review) => ({
        id: review.id,
        text: (review.text || "").slice(0, 3000),
        url: review.url || null,
      })),
    });
    console.log(`\n${anime.title} (${key})`);
    console.log(
      `review evidence verdict: ${evaluation.verdict.label} (${evaluation.verdict.score ?? "n/a"}/10)`,
    );
    console.log(
      `reviews: ${evaluation.usableReviews} usable / ${evaluation.receivedReviews} received`,
    );
    console.log(`summary: ${evaluation.verdict.explanation}`);
    if (evaluation.editorialTake) {
      console.log(
        `\ntake (${evaluation.editorialTake.citedReviewIds.length} cited):\n${evaluation.editorialTake.text}`,
      );
      console.log(`cited: ${evaluation.editorialTake.citedReviewIds.join(", ")}`);
    } else {
      console.log(
        "\ntake: unavailable (set AI_DEBUG=true for validation/failure diagnostics)",
      );
      process.exitCode = 1;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    errors.push({ key, message });
    console.error(`\n=== ${key} ===`);
    console.error(message);
    process.exitCode = 1;
  }
}

if (output) {
  await writeFile(
    output,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        promptVersion: PROMPT_VERSION,
        model: env.AI_MODEL,
        maxReviews: env.AI_MAX_REVIEWS,
        maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS,
        results,
        errors,
      },
      null,
      2,
    ),
  );
  console.log(`\nReview report saved to ${output}`);
}
