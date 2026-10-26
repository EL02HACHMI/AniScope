// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  emptyPassport,
  trackViewed,
  type PassportRecord,
} from "../src/shared/passport";
import {
  passportHas,
  passportStore,
  usePassport,
} from "../src/passport/passport-store";
import type { Anime } from "../src/shared/types";

const NOW = "2026-10-26T12:00:00.000Z";
const FRIEREN = {
  id: "myanimelist:58567",
  title: "Frieren",
  poster: null,
  genres: ["Adventure"],
  publicPath: "/anime/frieren-58567",
} as unknown as Anime;

const stored = (): PassportRecord =>
  JSON.parse(localStorage.getItem("aniscope.passport.v1") || "null");

beforeEach(() => {
  localStorage.clear();
  passportStore.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("passport store", () => {
  it("persists tracked views to localStorage", () => {
    passportStore.trackViewed(FRIEREN);
    expect(stored().viewed).toHaveLength(1);
    expect(stored().viewed[0].title).toBe("Frieren");
  });

  it("round-trips watchlist and ratings through storage", () => {
    passportStore.toggleWatchlist(FRIEREN);
    passportStore.setRating(FRIEREN, 8);
    expect(passportHas(passportStore.current(), "watchlist", FRIEREN.id)).toBe(true);
    expect(passportStore.current().ratings[0].rating).toBe(8);
  });

  it("re-reads storage when another tab writes (storage event)", () => {
    const unsubscribe = passportStore.subscribe(() => {});
    passportStore.toggleWatchlist(FRIEREN);
    // Simulate another tab overwriting storage.
    localStorage.setItem(
      "aniscope.passport.v1",
      JSON.stringify(trackViewed(emptyPassport(), FRIEREN, NOW)),
    );
    window.dispatchEvent(new StorageEvent("storage", { key: "aniscope.passport.v1" }));
    expect(passportHas(passportStore.current(), "watchlist", FRIEREN.id)).toBe(false);
    expect(passportStore.current().viewed).toHaveLength(1);
    unsubscribe();
  });

  it("keeps working when localStorage throws", () => {
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("quota");
      });
    passportStore.toggleWatchlist(FRIEREN);
    expect(passportHas(passportStore.current(), "watchlist", FRIEREN.id)).toBe(true);
    setItem.mockRestore();
  });

  it("clears storage completely", () => {
    passportStore.trackViewed(FRIEREN);
    passportStore.clear();
    expect(stored()).toBeNull();
    expect(passportStore.current()).toEqual(emptyPassport());
  });

  it("exports the current record as pretty JSON", () => {
    passportStore.trackViewed(FRIEREN);
    const exported = JSON.parse(passportStore.export());
    expect(exported.version).toBe(1);
    expect(exported.viewed[0].id).toBe(FRIEREN.id);
  });

  it("exposes a reactive hook driven by store updates", async () => {
    const { renderHook, act } = await import("@testing-library/react");
    const { result } = renderHook(() => usePassport());
    expect(result.current).toEqual(emptyPassport());
    act(() => {
      passportStore.trackViewed(FRIEREN);
    });
    expect(result.current.viewed).toHaveLength(1);
  });

  it("replaces the record with a valid import", () => {
    const imported = trackViewed(emptyPassport(), FRIEREN, NOW);
    passportStore.replace(imported);
    expect(passportStore.current().viewed).toHaveLength(1);
  });

  it("returns a stable snapshot object when storage is empty (React #185)", async () => {
    localStorage.clear();
    vi.resetModules();
    const fresh = await import("../src/passport/passport-store");
    const first = fresh.passportStore.current();
    const second = fresh.passportStore.current();
    expect(first).toBe(second);
  });
});
