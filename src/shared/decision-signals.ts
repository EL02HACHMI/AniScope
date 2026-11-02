import { z } from "zod";
import { eligibleReviews } from "./review-filter.js";
import { spoilerSafeReviews } from "./review-insights.js";
import type { Review } from "./types.js";

const evidenceSchema = z
  .object({
    reviewId: z.string().min(1),
    excerpt: z.string().min(1).max(220),
    url: z.string().url().nullable(),
  })
  .strict();

const signalSchema = <T extends [string, ...string[]]>(kinds: T) =>
  z
    .object({
      kind: z.enum(kinds),
      label: z.string().min(1),
      evidenceCount: z.number().int().nonnegative(),
      evidence: z.array(evidenceSchema).max(2),
    })
    .strict();

export const decisionSignalsSchema = z
  .object({
    hook: signalSchema([
      "INSTANT_HOOK",
      "SLOW_BURN",
      "PEAK_AND_DIP",
      "UNVERIFIED",
    ]),
    ending: signalSchema([
      "SATISFYING_ENDING",
      "READ_THE_MANGA",
      "ORIGINAL_ENDING_WARNING",
      "UNVERIFIED",
    ]),
  })
  .strict();

export type DecisionSignals = z.infer<typeof decisionSignalsSchema>;

type HookKind = Exclude<DecisionSignals["hook"]["kind"], "UNVERIFIED">;
type EndingKind = Exclude<DecisionSignals["ending"]["kind"], "UNVERIFIED">;

const hookPatterns: Record<HookKind, RegExp> = {
  INSTANT_HOOK:
    /\b(?:episode\s*(?:1|one)|first episode|opening episode|from the (?:very )?start|from episode (?:1|one)|hooked (?:me )?(?:immediately|instantly|from the start)|(?:immediately|instantly) hooked|grabs? you immediately|strong opening|engaging from the start|great (?:first|opening) episode|starts? (?:strong|fast))\b/i,
  SLOW_BURN:
    /\b(?:slow[ -]?burn|slow start|starts? slow|takes? (?:a few|several|\d+) episodes|gets? good (?:after|around|by)|requires patience|patient viewers?)\b/i,
  PEAK_AND_DIP:
    /\b(?:falls? off|fell off|quality decline|drops? off after|strong start.{0,45}weak|later episodes.{0,35}(?:weaker|worse)|second half.{0,35}(?:weaker|worse|decline))\b/i,
};

const endingPatterns: Record<EndingKind, RegExp> = {
  SATISFYING_ENDING:
    /\b(?:satisfying (?:ending|finale|conclusion)|strong (?:ending|finale)|great (?:ending|finale)|(?:ending|finale) (?:is|was|feels?) (?:good|great|excellent|rewarding|satisfying)|lands? the ending|rewarding conclusion|ending works? well|wrapped? up (?:well|beautifully))\b/i,
  READ_THE_MANGA:
    /\b(?:read the manga|manga continues|cliffhanger ending|ends? on a cliffhanger|unfinished (?:story|adaptation)|incomplete adaptation|unresolved ending)\b/i,
  ORIGINAL_ENDING_WARNING:
    /\b(?:anime[ -]?original ending|original ending|deviates? from the manga|different from the manga ending|non[ -]?canon ending)\b/i,
};

function sentences(text: string) {
  return text
    .normalize("NFKC")
    .replace(/<[^>]*>/g, " ")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter((sentence) => sentence.length >= 12)
    .map((sentence) =>
      sentence.length <= 220
        ? sentence
        : `${sentence.slice(0, 216).trimEnd()}…`,
    );
}

function collect<K extends string>(
  reviews: Review[],
  patterns: Record<K, RegExp>,
) {
  const rows = new Map<
    K,
    Array<{ reviewId: string; excerpt: string; url: string | null }>
  >();
  for (const review of reviews) {
    const matches = new Map<K, string>();
    for (const sentence of sentences(review.text || "")) {
      for (const [key, pattern] of Object.entries(patterns) as Array<
        [K, RegExp]
      >)
        if (!matches.has(key) && pattern.test(sentence)) matches.set(key, sentence);
    }
    // Ambiguous reviews support no single badge.
    if (matches.size !== 1) continue;
    const [key, excerpt] = [...matches][0]!;
    const group = rows.get(key) || [];
    group.push({ reviewId: review.id, excerpt, url: review.url });
    rows.set(key, group);
  }
  return rows;
}

function winner<K extends string>(rows: Map<K, Array<unknown>>) {
  const ranked = [...rows.entries()].sort(
    (left, right) => right[1].length - left[1].length,
  );
  const first = ranked[0];
  if (!first || first[1].length < 3) return null;
  if (ranked[1]?.[1].length === first[1].length) return null;
  return first[0];
}

export function analyzeDecisionSignals(reviews: Review[]): DecisionSignals {
  const usable = spoilerSafeReviews(eligibleReviews(reviews));
  const hookRows = collect(usable, hookPatterns);
  const endingRows = collect(usable, endingPatterns);
  const hook = winner(hookRows);
  const ending = winner(endingRows);
  const hookLabels: Record<HookKind, string> = {
    INSTANT_HOOK: "Instant hook",
    SLOW_BURN: "Slow burn with payoff",
    PEAK_AND_DIP: "Peak and dip",
  };
  const endingLabels: Record<EndingKind, string> = {
    SATISFYING_ENDING: "Satisfying ending",
    READ_THE_MANGA: "Read the manga warning",
    ORIGINAL_ENDING_WARNING: "Original ending warning",
  };
  const output = <K extends string>(
    key: K | null,
    rows: Map<K, Array<{ reviewId: string; excerpt: string; url: string | null }>>,
    labels: Record<K, string>,
  ) =>
    key
      ? {
          kind: key,
          label: labels[key],
          evidenceCount: rows.get(key)!.length,
          evidence: rows.get(key)!.slice(0, 2),
        }
      : {
          kind: "UNVERIFIED" as const,
          label: "Not verified",
          evidenceCount: 0,
          evidence: [],
        };
  return decisionSignalsSchema.parse({
    hook: output(hook, hookRows, hookLabels),
    ending: output(ending, endingRows, endingLabels),
  });
}
