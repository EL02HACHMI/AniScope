import { expect, it } from "vitest";
import {
  splitPreferences,
  analyzeLocally,
  estimateLocalAffinity,
} from "../server/local-ai";
import { anime, review } from "./fixtures";
it("separates explicit avoidances in French, English and Arabic before semantic matching", () => {
  expect(
    splitPreferences("J’aime les aventures mais je déteste les romances"),
  ).toMatchObject({ likes: "J’aime les aventures", avoid: "les romances" });
  expect(
    splitPreferences("I love space adventures but I hate horror"),
  ).toMatchObject({ likes: "I love space adventures", avoid: "horror" });
  expect(splitPreferences("أحب المغامرات ولكن لا أحب الرعب")).toMatchObject({
    likes: "أحب المغامرات",
    avoid: "الرعب",
  });
});
it("keeps the French and English form examples' avoided fights out of positive preferences", () => {
  expect(
    splitPreferences(
      "j’aime les aventures et les personnages travaillés, mais pas les combats répétitifs.",
    ),
  ).toEqual({
    likes: "j’aime les aventures et les personnages travaillés",
    avoid: "les combats répétitifs",
  });
  expect(
    splitPreferences(
      "I enjoy adventures and well-developed characters, but not repetitive fights.",
    ),
  ).toEqual({
    likes: "I enjoy adventures and well-developed characters",
    avoid: "repetitive fights",
  });
  expect(
    splitPreferences(
      "I enjoy adventures and well-developed characters, but dislike repetitive fights.",
    ),
  ).toEqual({
    likes: "I enjoy adventures and well-developed characters",
    avoid: "repetitive fights",
  });
  expect(
    splitPreferences("Notable adventures and passionate characters"),
  ).toEqual({
    likes: "Notable adventures and passionate characters",
    avoid: "",
  });
});
it("refuses insufficient review evidence before loading or downloading a model", async () => {
  await expect(analyzeLocally([review], "fr")).rejects.toMatchObject({
    code: "INSUFFICIENT_SAMPLE",
  });
  await expect(
    estimateLocalAffinity(anime, [], {
      language: "en",
      preferences: "I enjoy space adventures.",
    }),
  ).rejects.toMatchObject({ code: "INSUFFICIENT_SAMPLE" });
});
