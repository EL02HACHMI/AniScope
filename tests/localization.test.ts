import { expect, it } from "vitest";
import { requestLanguage, serverMessage } from "../server/localization";
it("validates public language links and translates initial server metadata", () => {
  expect(requestLanguage("/?lang=ar")).toBe("ar");
  expect(requestLanguage("/?lang=en")).toBe("en");
  expect(requestLanguage("/?lang=invalid")).toBe("fr");
  expect(serverMessage("Accueil", "ar")).toBe("الرئيسية");
  expect(serverMessage("Accueil", "en")).toBe("Home");
  expect(serverMessage("Accueil", "fr")).toBe("Accueil");
});
