import { describe, expect, it } from "vitest";
import { analyzeDecisionSignals } from "../src/shared/decision-signals";
import type { Review } from "../src/shared/types";
import { positiveEvaluationReviews } from "./fixtures";

function review(id: string, text: string): Review {
  return {
    ...positiveEvaluationReviews[0]!,
    id: `decision:${id}`,
    externalId: `decision-${id}`,
    author: `Decision fixture ${id}`,
    text: `${text} This additional sentence keeps the deterministic review long enough for analysis ${id}.`,
  };
}

describe("review grounded decision signals", () => {
  it("requires three distinct reviews for an Instant Hook badge", () => {
    const result = analyzeDecisionSignals([
      review("instant-1", "The first episode is a strong opening and hooked me immediately."),
      review("instant-2", "Episode one grabs you immediately with an excellent opening."),
      review("instant-3", "I was instantly hooked from the very start of the series."),
      review("slow-1", "It starts slow and requires patience before it becomes engaging."),
    ]);
    expect(result.hook.kind).toBe("INSTANT_HOOK");
    expect(result.hook.label).toBe("Instant hook");
    expect(result.hook.evidenceCount).toBe(3);
    expect(result.hook.evidence).toHaveLength(2);
  });

  it("recognizes a repeated slow burn signal", () => {
    const result = analyzeDecisionSignals([
      review("slow-1", "This is a slow burn that requires patience from viewers."),
      review("slow-2", "The story starts slow but becomes rewarding after several episodes."),
      review("slow-3", "It takes a few episodes to become engaging, so patient viewers benefit."),
    ]);
    expect(result.hook.kind).toBe("SLOW_BURN");
  });

  it("keeps tied or undersupported hook claims unverified", () => {
    const tied = analyzeDecisionSignals([
      review("instant-1", "The first episode is a strong opening and hooked me immediately."),
      review("instant-2", "Episode one grabs you immediately with a great opening."),
      review("instant-3", "I was instantly hooked from the very start."),
      review("slow-1", "This is a slow burn that requires patience."),
      review("slow-2", "The story starts slow and takes a few episodes."),
      review("slow-3", "Patient viewers may enjoy this slow burn."),
    ]);
    expect(tied.hook.kind).toBe("UNVERIFIED");
    const underSupported = analyzeDecisionSignals([
      review("under-1", "The first episode is a strong opening and hooked me immediately."),
      review("under-2", "Episode one grabs you immediately with a great opening."),
    ]);
    expect(underSupported.hook.kind).toBe("UNVERIFIED");
  });

  it("issues an ending indicator only from repeated spoiler safe language", () => {
    const result = analyzeDecisionSignals([
      review("ending-1", "The satisfying ending gives the character arc a strong conclusion."),
      review("ending-2", "The finale is rewarding and the ending works well."),
      review("ending-3", "It lands the ending with a satisfying conclusion."),
      { ...review("spoiler", "The ending works well and is satisfying."), spoiler: true },
    ]);
    expect(result.ending.kind).toBe("SATISFYING_ENDING");
    expect(result.ending.evidenceCount).toBe(3);
  });

  it("does not infer an ending warning from fewer than three reviews", () => {
    const result = analyzeDecisionSignals([
      review("manga-1", "The unfinished adaptation ends on a cliffhanger."),
      review("manga-2", "You need to read the manga because the manga continues."),
    ]);
    expect(result.ending.kind).toBe("UNVERIFIED");
  });
});
