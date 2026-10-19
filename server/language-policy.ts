// AniWorth English-only analysis policy.
// Every user-facing AI analysis field must be written in natural, fluent
// English, regardless of the anime's metadata language, source review language,
// requested UI locale or browser settings. This module is the single
// enforcement point used by every generation path (review analysis, editorial,
// watch guide, affinity), every cache read and every API response boundary.

import { AppError } from "./lib.js";

export const ANALYSIS_LANGUAGE_POLICY =
  "You must write every user-facing analysis field in natural, fluent English. English is the only supported output language. Never generate French, Arabic, or another language in any analysis field. This rule applies regardless of the anime's country of origin, title, metadata language, source reviews, or language used in the input data. Translate relevant source information into English before incorporating it into the analysis. Preserve official anime titles, character names, Japanese terms, and established proper nouns when appropriate.";

// Non-Latin scripts never appear in English prose (official Japanese titles
// written in kana/kanji are handled separately as allowed proper nouns).
const FOREIGN_SCRIPTS =
  /[\u0400-\u04ff\u0370-\u03ff\u0590-\u05ff\u0600-\u06ff\uac00-\ud7af]/u;

// Unambiguous French/Spanish/Portuguese/Italian/German/Dutch function words.
// Deliberately excludes single letters ("a", "o") and cross-language overlaps
// so English prose never trips the detector; it is a safeguard, not proof.
const FOREIGN_WORD =
  /\b(?:le|les|des|une|est|sont|très|avec|pour|dans|nous|vous|cette|cet|notre|votre|j'aime| aimé|au|aux|chez|plus|moins|bien|mal|episode[s]?|saison[s]?|histoire|personnage[s]?|animation|musique|rythme|scénario|début|fin|finale|trop|assez|vraiment|jamais|toujours|quelque|beaucoup|peu|dit|dire|fait|faire|autre|autres|même|entre|après|avant|vers|sans|sous|donc|or|car|si|son|ses|mon|ma|mes|ton|ta|tes|el|los|las|una|uno|está|más|pero|porque|como|não|mais|também|sono|nella|dalla|molto|questo|anche|che|und|ist|nicht|mit|für|sehr|über|hét|een|van|met|niet|voor|wel)\b/iu;

// Accented characters outside plain ASCII mark non-English prose unless every
// accented token is an established English loanword.
const ACCENTED_TOKEN = /[A-Za-z][A-Za-zà-öø-ÿ]*(?:[àâçéèêëîïôùûüœſñáíóúäößåæø][A-Za-zà-öø-ÿ]*)+/gu;

const ENGLISH_EXCEPTIONS = new Set([
  "café", "fiancé", "fiancée", "cliché", "résumé", "resume", "touché",
  "croissant", "naïve", "naïveté", "crème", "brûlée", "exposé", "garçon",
  "hors", "vita", "salsa", "avis", "fajita", "piñata",
]);

export function containsNonEnglish(text: string): boolean {
  if (!text) return false;
  if (FOREIGN_SCRIPTS.test(text)) return true;
  if (FOREIGN_WORD.test(text)) return true;
  const accented = text.match(ACCENTED_TOKEN);
  if (accented?.length) {
    return !accented.every((token) =>
      ENGLISH_EXCEPTIONS.has(token.toLowerCase()),
    );
  }
  return false;
}

export function firstNonEnglishField(
  fields: Iterable<[string, string | null | undefined]>,
): string | null {
  for (const [name, value] of fields) {
    if (typeof value === "string" && containsNonEnglish(value)) return name;
  }
  return null;
}

// Collect every free-text slot the model owns. Keys mirror the AI JSON shapes
// (analysisSchema, editorialDraftSchema, watchGuideDraftSchema,
// affinityOutputSchema); unknown keys are ignored.
export function analysisTextFields(value: unknown): [string, string][] {
  const out: [string, string][] = [];
  const walk = (node: unknown, path: string) => {
    if (typeof node === "string") {
      out.push([path, node]);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${path}[${index}]`));
      return;
    }
    if (node && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        if (key === "reviewIds" || key === "id" || key === "url") continue;
        if (child === null || child === undefined) continue;
        walk(child, path ? `${path}.${key}` : key);
      }
    }
  };
  walk(value, "");
  return out;
}

// Deterministic pre-response validation boundary shared by every public
// analysis endpoint. `enforce` mode fails closed so a non-English analysis can
// never reach a client; report mode is used for best-effort logging.
export function assertEnglishAnalysis(
  value: unknown,
  options: { feature: string; enforce?: boolean } = { feature: "analysis" },
): { ok: boolean; offending: string[] } {
  const offending = analysisTextFields(value)
    .filter(([, text]) => containsNonEnglish(text))
    .map(([name]) => name);
  if (offending.length && options.enforce) {
    throw new AppError(
      502,
      `AI ${options.feature} output failed the English-only validation (${offending.join(", ")}).`,
      "AI_INVALID_OUTPUT",
    );
  }
  return { ok: offending.length === 0, offending };
}
