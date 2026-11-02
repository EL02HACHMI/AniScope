import { db } from "../server/db.js";
import { env } from "../server/config.js";
import { readdir, readFile, unlink } from "node:fs/promises";
import { resolve } from "node:path";
const now = new Date();
try {
  for (const name of ["translations", "community-analysis", "anime-themes", "evaluations"]) {
    const folder = resolve(".local", name);
    let removed = 0;
    for (const file of await readdir(folder).catch(() => [] as string[])) {
      if (!/^[a-f0-9]{64}\.json$/.test(file)) continue;
      const path = resolve(folder, file);
      try {
        const value = JSON.parse(await readFile(path, "utf8"));
        if (value.expiresAt < now.getTime()) {
          await unlink(path);
          removed++;
        }
      } catch {
        /* Do not remove unknown files. */
      }
    }
    console.log(`Expired ${name} records removed:`, removed);
  }
  if (env.DATABASE_URL) {
    const result = await db.$transaction([
      db.session.deleteMany({ where: { expiresAt: { lt: now } } }),
      db.billingCheckout.deleteMany({ where: { expiresAt: { lt: now } } }),
      db.reviewMetadata.deleteMany({ where: { expiresAt: { lt: now } } }),
      db.animeSummary.deleteMany({ where: { expiresAt: { lt: now } } }),
      db.animeThemeCache.deleteMany({ where: { expiresAt: { lt: now } } }),
      db.communityAnalysisCache.deleteMany({
        where: { expiresAt: { lt: now } },
      }),
    ]);
    console.log(
      "Purged expired records:",
      result.map((x) => x.count),
    );
  }
} finally {
  await db.$disconnect();
}
