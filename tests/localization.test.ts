import { expect, it } from "vitest";
import { requestLanguage, serverMessage } from "../server/localization";
it("resolves all supported public languages", () => {
  expect(requestLanguage("/?lang=fr")).toBe("fr");
  expect(requestLanguage("/?lang=ar")).toBe("ar");
  expect(requestLanguage("/?lang=en")).toBe("en");
  expect(requestLanguage("/?lang=invalid")).toBe("fr");
  expect(serverMessage("Accueil", "fr")).toBe("Accueil");
  expect(serverMessage("Accueil", "en")).toBe("Home");
  expect(serverMessage("Accueil", "ar")).toBe("الرئيسية");
});
