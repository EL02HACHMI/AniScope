import { describe, expect, it } from "vitest";
import {
  readRouletteUsage,
  rouletteFreePeriodMs,
  signRouletteUsage,
} from "../server/roulette-quota";

const secret = "TEST FIXTURE — stable weekly roulette signing secret";
const usage = { usedAt: 1_800_000_000_000, sessionId: "a".repeat(36) };

describe("weekly per-browser roulette quota cookie", () => {
  it("accepts a valid signed usage record during its seven-day window", () => {
    const cookie = signRouletteUsage(usage, secret);
    expect(readRouletteUsage(cookie, usage.usedAt + 1, secret)).toEqual(usage);
  });

  it("rejects a modified or differently signed cookie", () => {
    const cookie = signRouletteUsage(usage, secret);
    expect(readRouletteUsage(cookie.replace("a".repeat(36), "b".repeat(36)), usage.usedAt + 1, secret)).toBeNull();
    expect(readRouletteUsage(cookie, usage.usedAt + 1, "another secret")).toBeNull();
  });

  it("allows the browser to use the roulette again after seven days", () => {
    const cookie = signRouletteUsage(usage, secret);
    expect(
      readRouletteUsage(cookie, usage.usedAt + rouletteFreePeriodMs, secret),
    ).toBeNull();
  });
});
