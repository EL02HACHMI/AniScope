import { expect, it, vi } from "vitest";
import {
  animeHref,
  publicAnimePath,
  slugifyTitle,
  parsePublicAnimeParam,
} from "../src/shared/slug";
import { resolveAnimeKey } from "../server/anime-url";
import { AppError } from "../server/lib";
import { anime } from "./fixtures";
import { providers } from "../server/catalog";

it("creates deterministic, readable, accent-normalized and non-Latin paths", () => {
  expect(slugifyTitle("L’Attaque des Titans : Édition")).toBe(
    "l-attaque-des-titans-edition",
  );
  expect(slugifyTitle("Steins;Gate")).toBe("steins-gate");
  for (const title of ["進撃の巨人", "هجوم العمالقة", "!!!"]) {
    expect(publicAnimePath({ ...anime, title })).toMatch(/^\/anime\/.+-1$/);
  }
  expect(animeHref({ ...anime, title: "One Punch Man", malId: 30276 })).toBe(
    "/anime/one-punch-man-30276",
  );
  expect(publicAnimePath({ ...anime, title: "Same", malId: 2 })).not.toBe(
    publicAnimePath({ ...anime, title: "Same", malId: 3 }),
  );
  expect(
    publicAnimePath({
      ...anime,
      id: "kitsu:1",
      malId: undefined,
      title: "Same",
    }),
  ).toBe("/anime/same-k1");
  expect(parsePublicAnimeParam("cowboy-bebop-a1")).toMatchObject({
    providerId: "anilist:1",
  });
});
it("resolves stable IDs without an index or title search, and preserves real errors", async () => {
  expect(await resolveAnimeKey("anything-a1")).toBe("anilist:1");
  expect(await resolveAnimeKey("anything-k1")).toBe("kitsu:1");
  expect(await resolveAnimeKey("tenrai:30276")).toBe("tenrai:30276");
  await expect(resolveAnimeKey("unknown-title")).rejects.toMatchObject({
    statusCode: 404,
  });
  const provider = providers.find((p) => p.name === "tenrai")!;
  const status = vi
    .spyOn(provider, "status")
    .mockReturnValue({ ...provider.status(), enabled: true });
  const detail = vi
    .spyOn(provider, "detail")
    .mockResolvedValue({ ...anime, id: "tenrai:30276", malId: 30276 });
  try {
    expect(await resolveAnimeKey("wrong-title-30276")).toBe("tenrai:30276");
  } finally {
    detail.mockRestore();
    status.mockRestore();
  }
});
it("falls back to the next MAL mirror when a provider is unreachable", async () => {
  const mal = providers.find((p) => p.name === "myanimelist")!;
  const tenrai = providers.find((p) => p.name === "tenrai")!;
  const malStatus = vi
    .spyOn(mal, "status")
    .mockReturnValue({ ...mal.status(), enabled: true });
  const tenraiStatus = vi
    .spyOn(tenrai, "status")
    .mockReturnValue({ ...tenrai.status(), enabled: true });
  const malDetail = vi
    .spyOn(mal, "detail")
    .mockRejectedValue(
      new AppError(502, "Connection failed", "PROVIDER_NETWORK"),
    );
  const tenraiDetail = vi
    .spyOn(tenrai, "detail")
    .mockResolvedValue({ ...anime, id: "tenrai:9253", malId: 9253 });
  try {
    expect(await resolveAnimeKey("steins-gate-9253")).toBe("tenrai:9253");
  } finally {
    tenraiDetail.mockRestore();
    malDetail.mockRestore();
    tenraiStatus.mockRestore();
    malStatus.mockRestore();
  }
});
