import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const configuration = vi.hoisted(() => ({
  COMMUNITY_ANALYSIS_ON_DEMAND: false,
  COMMUNITY_ANALYSIS_ON_DEMAND_DAILY_LIMIT: 30,
}));
vi.mock("../server/config", () => ({ env: configuration }));
vi.mock("../server/community-analysis", () => ({
  communityGenerationConfigured: vi.fn(),
}));

import { communityGenerationConfigured } from "../server/community-analysis";
import {
  resetCommunityAnalysisOnDemandState,
  tryScheduleCommunityAnalysisOnDemand,
} from "../server/community-on-demand";

const original = { ...configuration };
function flush() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0));
}

describe("community analysis on-demand scheduling", () => {
  beforeEach(() => {
    resetCommunityAnalysisOnDemandState();
    Object.assign(configuration, original);
    configuration.COMMUNITY_ANALYSIS_ON_DEMAND = true;
    vi.mocked(communityGenerationConfigured).mockReturnValue(true);
  });

  afterEach(() => {
    resetCommunityAnalysisOnDemandState();
    Object.assign(configuration, original);
  });

  it("does not schedule when disabled or no generative provider is configured", () => {
    configuration.COMMUNITY_ANALYSIS_ON_DEMAND = false;
    const start = vi.fn(async () => {});
    expect(tryScheduleCommunityAnalysisOnDemand("anilist:1", start)).toBe(false);
    expect(start).not.toHaveBeenCalled();

    configuration.COMMUNITY_ANALYSIS_ON_DEMAND = true;
    vi.mocked(communityGenerationConfigured).mockReturnValue(false);
    expect(tryScheduleCommunityAnalysisOnDemand("anilist:1", start)).toBe(false);
    expect(start).not.toHaveBeenCalled();
  });

  it("schedules a task once while the same anime is in flight", async () => {
    let resolveTask: () => void = () => {};
    const start = vi.fn(() => new Promise<void>((resolve) => { resolveTask = resolve; }));
    expect(tryScheduleCommunityAnalysisOnDemand("anilist:1", start)).toBe(true);
    expect(tryScheduleCommunityAnalysisOnDemand("anilist:1", start)).toBe(false);
    expect(start).toHaveBeenCalledTimes(1);
    resolveTask();
    await flush();
    expect(tryScheduleCommunityAnalysisOnDemand("anilist:1", start)).toBe(true);
    resolveTask();
    await flush();
  });

  it("respects the configured daily budget across distinct anime", () => {
    configuration.COMMUNITY_ANALYSIS_ON_DEMAND_DAILY_LIMIT = 1;
    const first = vi.fn(async () => {});
    const second = vi.fn(async () => {});
    expect(tryScheduleCommunityAnalysisOnDemand("anilist:1", first)).toBe(true);
    expect(tryScheduleCommunityAnalysisOnDemand("anilist:2", second)).toBe(false);
    expect(second).not.toHaveBeenCalled();
  });

  it("cooldowns a failed title while allowing other titles", async () => {
    const failing = vi.fn(async () => { throw new Error("boom"); });
    expect(tryScheduleCommunityAnalysisOnDemand("anilist:1", failing)).toBe(true);
    await flush();
    expect(tryScheduleCommunityAnalysisOnDemand("anilist:1", failing)).toBe(false);

    const ok = vi.fn(async () => {});
    expect(tryScheduleCommunityAnalysisOnDemand("anilist:2", ok)).toBe(true);
    await flush();
    expect(tryScheduleCommunityAnalysisOnDemand("anilist:3", vi.fn(async () => {}))).toBe(true);
  });
});
