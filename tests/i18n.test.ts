// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import english from "../src/locales/en.json";
import { intlLocale, locale, setLocale, tr } from "../src/i18n";
afterEach(() => {
  setLocale("en");
  localStorage.clear();
});
it("updates document language, direction and stored preference", () => {
  setLocale("en");
  setLocale("fr");
  expect(locale).toBe("fr");
  expect(document.documentElement.lang).toBe("fr");
  expect(document.documentElement.dir).toBe("ltr");
  expect(localStorage.getItem("aniscope.language")).toBe("fr");
  expect(intlLocale()).toBe("fr-FR");
  setLocale("en");
  expect(locale).toBe("en");
  expect(document.documentElement.lang).toBe("en");
  expect(document.documentElement.dir).toBe("ltr");
  expect(localStorage.getItem("aniscope.language")).toBe("en");
  expect(intlLocale()).toBe("en-GB");
  setLocale("ar");
  expect(locale).toBe("ar");
  expect(document.documentElement.lang).toBe("ar");
  expect(document.documentElement.dir).toBe("rtl");
  expect(localStorage.getItem("aniscope.language")).toBe("ar");
  expect(intlLocale()).toBe("ar");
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
});
it("keeps unknown content intact and supports interpolation", () => {
  setLocale("en");
  expect(tr("TEST FIXTURE — original source content")).toBe(
    "TEST FIXTURE — original source content",
  );
  expect(tr("Hello {0}.", ["Test"])).toBe("Hello Test.");
});
it("provides a complete English catalogue for every static UI translation", () => {
  const keys = new Set(Object.keys(english));
  const missing: string[] = [];
  for (const path of [
    "src/App.tsx",
    "src/components.tsx",
    "src/LanguageSelector.tsx",
    "src/AffinityPanel.tsx",
    "src/AnimeIntroduction.tsx",
    ...readdirSync("src/detail")
      .filter((name) => /\.tsx?$/.test(name))
      .map((name) => "src/detail/" + name),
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
  for (const [key, value] of Object.entries(english))
    expect(value.trim(), key).not.toBe("");
});
