import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { env } from "./config.js";

export const EVALUATION_CACHE_TTL = 6 * 3600000;
const folder = resolve(".local", "evaluations");
const recordSchema = z.object({
  inputHash: z.string().regex(/^[a-f0-9]{64}$/),
  generatedAt: z.number().finite(),
  expiresAt: z.number().finite(),
  draft: z.unknown(),
});

function recordPath(inputHash: string, directory: string) {
  if (!/^[a-f0-9]{64}$/.test(inputHash))
    throw new Error("Invalid evaluation fingerprint.");
  return resolve(directory, inputHash + ".json");
}

/** Shared by the preview CLI and web process; ordinary tests never use real files. */
export async function readEvaluationDraft(inputHash: string, directory?: string) {
  if (!directory && env.NODE_ENV === "test") return null;
  try {
    const record = recordSchema.parse(
      JSON.parse(await readFile(recordPath(inputHash, directory || folder), "utf8")),
    );
    if (
      record.inputHash !== inputHash ||
      record.generatedAt > Date.now() ||
      record.expiresAt !== record.generatedAt + EVALUATION_CACHE_TTL ||
      record.expiresAt <= Date.now()
    )
      return null;
    // The caller revalidates the draft and its citations against current reviews.
    return record.draft;
  } catch {
    return null;
  }
}

export async function writeEvaluationDraft(
  inputHash: string,
  draft: unknown,
  generatedAt = Date.now(),
  directory?: string,
) {
  if (!directory && env.NODE_ENV === "test") return;
  const expiresAt = generatedAt + EVALUATION_CACHE_TTL;
  if (
    !Number.isFinite(generatedAt) ||
    generatedAt > Date.now() ||
    expiresAt <= Date.now()
  )
    throw new Error("The evaluation preview is expired or has an invalid date.");
  const path = recordPath(inputHash, directory || folder);
  const temporary = path + "." + randomUUID() + ".tmp";
  await mkdir(directory || folder, { recursive: true });
  try {
    await writeFile(
      temporary,
      JSON.stringify({ inputHash, generatedAt, expiresAt, draft }),
      { encoding: "utf8", flag: "wx" },
    );
    await rename(temporary, path);
  } finally {
    await unlink(temporary).catch(() => undefined);
  }
}
