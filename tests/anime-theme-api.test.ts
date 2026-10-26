import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { buildApp } from "../server/app";
import { providers } from "../server/catalog";
import * as themeEngine from "../server/anime-theme";
import { animeThemeResponseSchema } from "../src/shared/anime-theme";
import { anime } from "./fixtures";

const app = await buildApp();
beforeAll(() => app.ready());
afterAll(() => app.close());
afterEach(() => vi.restoreAllMocks());

function theme() {
  return animeThemeResponseSchema.parse({
    version: 1, status: "extracted", poster: "https://cdn.myanimelist.net/images/anime/5/test.jpg",
    generatedAt: "2026-10-26T12:00:00.000Z",
    palette: {primary: "#35A3E8", accent: "#FAC453", background: "#0C1624", surface: "#162337", text: "#F4F7FC", muted: "#AFBCD0", accentText: "#151922"},
  });
}

it("extracts the theme only from the resolved catalogue poster", async () => {
  const prepared = theme();
  const item = {...anime, id: "anilist:99601", poster: prepared.poster};
  vi.spyOn(providers[0], "detail").mockResolvedValue(item);
  const extract = vi.spyOn(themeEngine, "animeTheme").mockResolvedValue(prepared);
  const response = await app.inject("/api/v1/anime/anilist:99601/theme");
  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual(prepared);
  expect(extract).toHaveBeenCalledWith(expect.objectContaining(item));
});

it("rejects caller poster URLs and palettes before accessing a source", async () => {
  const source = vi.spyOn(providers[0], "detail");
  const extract = vi.spyOn(themeEngine, "animeTheme");
  for (const query of ["poster=https%3A%2F%2Fexample.invalid%2Fimage.jpg", "accent=%23ff0000"]){
    const response = await app.inject(`/api/v1/anime/anilist:99602/theme?${query}`);
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_INPUT");
  }
  expect(source).not.toHaveBeenCalled();
  expect(extract).not.toHaveBeenCalled();
});

it("provides no endpoint for callers to submit arbitrary theme data", async () => {
  const extract = vi.spyOn(themeEngine, "animeTheme");
  const response = await app.inject({method: "POST", url: "/api/v1/anime/anilist:99603/theme", payload: {poster: "https://example.invalid/image.jpg"}, headers: {origin: "http://localhost:5173"}});
  expect(response.statusCode).toBe(404);
  expect(extract).not.toHaveBeenCalled();
});
