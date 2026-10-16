// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import english from "../src/locales/en.json";
import arabic from "../src/locales/ar.json";
import { intlLocale, locale, setLocale, tr } from "../src/i18n";
afterEach(() => {
  setLocale("fr");
  localStorage.clear();
});
it("updates document language, direction and stored preference", () => {
  setLocale("ar");
  expect(locale).toBe("ar");
  expect(document.documentElement.lang).toBe("ar");
  expect(document.documentElement.dir).toBe("rtl");
  expect(localStorage.getItem("aniscope.language")).toBe("ar");
  expect(intlLocale()).toBe("ar");
  setLocale("en");
  expect(document.documentElement.dir).toBe("ltr");
});
it("translates static text, interpolation and server-authored messages", () => {
  setLocale("en");
  expect(tr("Accueil")).toBe("Home");
  expect(tr("Résultats pour « {0} »", ["Frieren"])).toBe(
    "Results for “Frieren”",
  );
  expect(tr("Fournisseur indisponible (HTTP 503).")).toBe(
    "Provider unavailable (HTTP 503).",
  );
  setLocale("ar");
  expect(tr("Accueil")).toBe("الرئيسية");
  expect(
    tr(
      "Genres en commun : Adventure. Similarité de métadonnées, sans personnalisation.",
    ),
  ).toContain("مغامرات");
});
it("keeps unknown content intact and supports French interpolation", () => {
  setLocale("en");
  expect(tr("TEST FIXTURE — original source content")).toBe(
    "TEST FIXTURE — original source content",
  );
  setLocale("fr");
  expect(tr("Bonjour {0}.", ["Test"])).toBe("Bonjour Test.");
});
it("provides matching complete English and Arabic catalogues for every static UI translation", () => {
  expect(Object.keys(english).sort()).toEqual(Object.keys(arabic).sort());
  const keys = new Set(Object.keys(english));
  const missing: string[] = [];
  for (const path of [
    "src/App.tsx",
    "src/components.tsx",
    "src/LanguageSelector.tsx",
    "src/AffinityPanel.tsx",
    "src/AnimeIntroduction.tsx",
    "src/ReviewActivityChart.tsx",
    ...readdirSync("src/pages").map((name) => "src/pages/" + name),
  ]) {
    const source = ts.createSourceFile(
      path,
      readFileSync(path, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    function visit(node: ts.Node) {
      if (
        ts.isCallExpression(node) &&
        node.expression.getText(source) === "tr" &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0]) &&
        !keys.has(node.arguments[0].text)
      )
        missing.push(node.arguments[0].text);
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  expect(missing).toEqual([]);
  for (const [key, value] of Object.entries(arabic)) {
    expect(value.trim(), key).not.toBe("");
    expect(english[key as keyof typeof english].trim(), key).not.toBe("");
  }
});
