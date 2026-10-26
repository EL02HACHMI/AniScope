import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Prisma } from "@prisma/client";
import {
  communityAnalysisSchema,
  hasCommunityEvidence,
  type CommunityAnalysis,
} from "../src/shared/community-analysis.js";
import type { Anime } from "../src/shared/types.js";
import { assertEnglishAnalysis } from "./language-policy.js";
import { Cache } from "./lib.js";
import { db } from "./db.js";
import { env } from "./config.js";

const folder = resolve(".local", "community-analysis");
const writes = new Map<string, Promise<void>>();
const memory = new Cache<CommunityAnalysis>(60_000, 300);
const DATABASE_TIMEOUT_MS = env.COMMUNITY_ANALYSIS_DATABASE_TIMEOUT_MS;
const DATABASE_COOLDOWN_MS = 5 * 60_000;
let databaseCooldown = 0;

/**
 * Collection timestamps and vote counts do not change the facts used by an
 * analysis. Vote totals move constantly, so including them would retire a
 * report within minutes even when the score itself has not changed.
 */
export function communityAnalysisContextHash(anime: Anime): string {
  const scores = anime.scores
    .map(({ provider, value, scale, url }) => ({
      provider,
      value,
      scale,
      url,
    }))
    .sort((left, right) =>
      JSON.stringify(left).localeCompare(JSON.stringify(right)),
    );
  return createHash("sha256")
    .update(
      JSON.stringify({
        title: anime.title,
        titles: [...anime.titles].sort(),
        genres: [...anime.genres].sort(),
        synopsis: anime.synopsis,
        format: anime.format,
        scores,
      }),
    )
    .digest("hex");
}

/** Keep catalogue identities out of filesystem path components. */
function reportPath(animeId: string, directory: string): string {
  const key = createHash("sha256").update(animeId).digest("hex");
  return resolve(directory, key + ".json");
}

/** Validate persisted content before it can enter a public response. */
function validateReport(value: unknown): CommunityAnalysis {
  const report = communityAnalysisSchema.parse(value);
  if (!hasCommunityEvidence(report))
    throw new Error("Community analysis contains unsupported citations.");
  if (Date.parse(report.generatedAt) >= report.expiresAt)
    throw new Error("Community analysis has an invalid retention period.");
  assertEnglishAnalysis(report, {
    feature: "community analysis",
    enforce: true,
  });
  return report;
}

/** Return a report only for the current catalogue facts and retention window. */
function usableReport(
  value: unknown,
  anime: Anime,
  contextHash = communityAnalysisContextHash(anime),
): CommunityAnalysis | null {
  try {
    const report = validateReport(value);
    if (
      report.animeId !== anime.id ||
      report.contextHash !== contextHash ||
      report.expiresAt <= Date.now()
    )
      return null;
    return report;
  } catch {
    return null;
  }
}

/** Bound optional database work so a cache outage cannot delay the catalogue. */
async function databaseCall<T>(operation: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Community analysis cache timeout.")),
          DATABASE_TIMEOUT_MS,
        );
      }),
    ]);
  } catch (error) {
    databaseCooldown = Date.now() + DATABASE_COOLDOWN_MS;
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Read the local fallback, used by tests, local development and outages. */
async function readFileReport(
  anime: Anime,
  directory: string,
  contextHash: string,
): Promise<CommunityAnalysis | null> {
  try {
    const report = usableReport(
      JSON.parse(await readFile(reportPath(anime.id, directory), "utf8")),
      anime,
      contextHash,
    );
    return report;
  } catch {
    // Missing, unreadable, old or malformed files are ordinary cache misses.
    return null;
  }
}

/** Write the filesystem fallback atomically. */
async function writeFileReport(
  report: CommunityAnalysis,
  directory: string,
): Promise<void> {
  const path = reportPath(report.animeId, directory);
  const task = (writes.get(path) || Promise.resolve())
    .catch(() => undefined)
    .then(async () => {
      const temporary = path + "." + randomUUID() + ".tmp";
      await mkdir(resolve(directory), { recursive: true });
      try {
        await writeFile(temporary, JSON.stringify(report), {
          encoding: "utf8",
          flag: "wx",
        });
        await rename(temporary, path);
      } finally {
        await unlink(temporary).catch(() => undefined);
      }
    });
  writes.set(path, task);
  try {
    await task;
  } finally {
    if (writes.get(path) === task) writes.delete(path);
  }
}

/**
 * Read a prepared report from PostgreSQL when configured, then from the local
 * fallback. A cache miss never requests generation or changes the stored report.
 * An explicit directory deliberately isolates tests and local tools from the DB.
 */
export async function readCachedCommunityAnalysis(
  anime: Anime,
  directory?: string,
): Promise<CommunityAnalysis | null> {
  const contextHash = communityAnalysisContextHash(anime);
  if (directory) return readFileReport(anime, directory, contextHash);

  const hit = memory.get(anime.id);
  if (hit) {
    const report = usableReport(hit, anime, contextHash);
    if (report) return report;
  }

  if (env.DATABASE_URL && databaseCooldown <= Date.now()) {
    try {
      const row = await databaseCall(() =>
        db.communityAnalysisCache.findUnique({
          where: { animeId: anime.id },
          select: { report: true },
        }),
      );
      if (row) {
        const report = usableReport(row.report, anime, contextHash);
        if (report) {
          memory.set(anime.id, report);
          return report;
        }
      }
      // PostgreSQL is authoritative when reachable: a missing or invalid row
      // must not revive a stale local file left by an earlier deployment.
      return null;
    } catch {
      /* Catalogue pages stay available if PostgreSQL is unavailable. */
    }
  }

  const report = await readFileReport(anime, folder, contextHash);
  if (report) memory.set(anime.id, report);
  return report;
}

/**
 * Persist only complete validated reports. PostgreSQL is authoritative in
 * production; the local file is used when no database is configured, or when a
 * caller explicitly supplies a directory for tests and local tools.
 */
export async function writeCommunityAnalysis(
  value: CommunityAnalysis,
  directory?: string,
): Promise<void> {
  const report = validateReport(value);
  if (report.expiresAt <= Date.now())
    throw new Error("An expired community analysis cannot be cached.");

  if (directory) {
    await writeFileReport(report, directory);
    return;
  }

  if (env.DATABASE_URL) {
    const record = {
      contextHash: report.contextHash,
      inputHash: report.inputHash,
      report: report as unknown as Prisma.InputJsonValue,
      generatedAt: new Date(report.generatedAt),
      expiresAt: new Date(report.expiresAt),
    };
    await databaseCall(() =>
      db.communityAnalysisCache.upsert({
        where: { animeId: report.animeId },
        create: { animeId: report.animeId, ...record },
        update: record,
      }),
    );
    memory.set(report.animeId, report);
    return;
  }

  await writeFileReport(report, folder);
  memory.set(report.animeId, report);
}
