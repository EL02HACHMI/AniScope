import { expect, it } from "vitest";
import { requestLanguage, serverMessage } from "../server/localization";
it("forces the public language to English", () => {
  expect(requestLanguage("/?lang=ar")).toBe("en");
  expect(requestLanguage("/?lang=en")).toBe("en");
  expect(requestLanguage("/?lang=invalid")).toBe("en");
  expect(serverMessage("Accueil", "en")).toBe("Home");
});
