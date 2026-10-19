import type { Review } from "./types.js";
export const normalizeTitle = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
export const titlesMatch = (a: string[], b: string[]) =>
  a.some((x) => b.some((y) => normalizeTitle(x) === normalizeTitle(y)));
export function normalizeScore(value: number, scale: number) {
  if (
    !Number.isFinite(scale) ||
    scale <= 0 ||
    value < 0 ||
    value > scale ||
    !Number.isFinite(value)
  )
    throw new Error("Invalid score");
  return (value / scale) * 10;
}
export function deduplicate(reviews: Review[]) {
  const seen = new Set<string>();
  return reviews.filter((r) => {
    if (!r.externalId) return true;
    const origin = ["jikan", "tenrai", "myanimelist"].includes(r.provider)
      ? "myanimelist"
      : r.provider;
    const key = origin + ":" + r.externalId;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export function statistics(reviews: Review[]) {
  const items = deduplicate(reviews);
  const counts = { positive: 0, mixed: 0, negative: 0, unclassified: 0 };
  for (const r of items) counts[r.sentiment]++;
  const classified = items.length - counts.unclassified;
  const rated = items
    .filter((r) => r.rating !== null)
    .map((r) => normalizeScore(r.rating!, r.scale));
  const mean = rated.length
    ? rated.reduce((a, b) => a + b, 0) / rated.length
    : null;
  const deviation =
    mean === null
      ? null
      : Math.sqrt(
          rated.reduce((s, x) => s + (x - mean) ** 2, 0) / rated.length,
        );
  return {
    sampleSize: items.length,
    classified,
    classificationOrigins: {
      source: items.filter(
        (r) => r.sentiment !== "unclassified" && r.sentimentOrigin === "source",
      ).length,
      ai: items.filter(
        (r) =>
          r.sentiment !== "unclassified" &&
          (r.sentimentOrigin === "ai" || (!r.sentimentOrigin && !!r.model)),
      ).length,
    },
    counts,
    percentages: Object.fromEntries(
      ["positive", "mixed", "negative"].map((k) => [
        k,
        classified ? (counts[k as keyof typeof counts] / classified) * 100 : 0,
      ]),
    ),
    mean,
    deviation,
    controversy:
      rated.length >= 20 && deviation !== null
        ? Math.min(100, (deviation / 4.5) * 100)
        : null,
    ratedSample: rated.length,
  };
}
