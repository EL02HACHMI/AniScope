import { db } from "../server/db.js";
const now = new Date();
try {
  const result = await db.$transaction([
    db.session.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.reviewMetadata.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.animeSummary.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  console.log(
    "Purged expired records:",
    result.map((x) => x.count),
  );
} finally {
  await db.$disconnect();
}
