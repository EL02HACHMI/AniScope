import { expect, it } from "vitest";
import {
  assertEnglishAnalysis,
  containsNonEnglish,
} from "../server/language-policy";
import { editorialRequestSchema } from "../src/shared/editorial";
import { affinityRequestSchema } from "../src/shared/affinity";
import { watchGuideRequestSchema } from "../src/shared/watch-guide";

it("accepts real English anime terminology and legitimate proper nouns", () => {
  expect(
    containsNonEnglish(
      "The animation and finale work, but some episodes repeat the same story.",
    ),
  ).toBe(false);
  expect(
    containsNonEnglish(
      "Son Goku and Van Hohenheim bring different strengths to their series.",
    ),
  ).toBe(false);
  expect(
    containsNonEnglish(
      "A strong adaptation of 進撃の巨人 with a cliché or two.",
    ),
  ).toBe(false);
});
it("rejects a foreign generated argument while preserving original evidence", () => {
  expect(() =>
    assertEnglishAnalysis(
      {
        summary: "A compelling story.",
        positive: [
          {
            text: "Les personnages sont intéressants et la musique est excellente.",
          },
        ],
      },
      { feature: "test", enforce: true },
    ),
  ).toThrow();
  expect(() =>
    assertEnglishAnalysis(
      {
        summary: "A compelling story.",
        evidence: [
          { excerpt: "Les personnages sont intéressants.", author: "مستخدم" },
        ],
        sources: ["原作"],
      },
      { feature: "test", enforce: true },
    ),
  ).not.toThrow();
});
it("normalizes legacy API language requests to English", () => {
  expect(editorialRequestSchema.parse({ language: "fr" }).language).toBe("en");
  expect(
    affinityRequestSchema.parse({
      language: "ar",
      preferences: "I enjoy character dramas.",
    }).language,
  ).toBe("en");
  expect(watchGuideRequestSchema.parse({ language: "ar" }).language).toBe("en");
});
