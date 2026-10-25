import { expect, it } from "vitest";
import { requestLanguage, serverMessage } from "../server/localization";
it("serves English for every public request regardless of legacy language query", () => {
  expect(requestLanguage("/?lang=fr")).toBe("en");
  expect(requestLanguage("/?lang=ar")).toBe("en");
  expect(requestLanguage("/?lang=en")).toBe("en");
  expect(requestLanguage("/?lang=invalid")).toBe("en");
  expect(serverMessage("Accueil", "en")).toBe("Home");
});
