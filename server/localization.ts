import english from "../src/locales/en.json" with { type: "json" };
import frenchOverrides from "../src/locales/fr.json" with { type: "json" };
import arabic from "../src/locales/ar.json" with { type: "json" };
export type Language = "fr" | "en" | "ar";
export function requestLanguage(url: string): Language {
  try {
    const requested = new URL(url, "http://aniworth.local").searchParams.get("lang");
    if (requested === "fr" || requested === "en" || requested === "ar")
      return requested;
  } catch {
    // A malformed URL uses the French default.
  }
  return "fr";
}
export function serverMessage(message: string, language: Language): string {
  const dictionary: Record<string, string> =
    language === "en"
      ? english
      : language === "ar"
        ? arabic
        : {
            ...Object.fromEntries(
              Object.entries(english).map(([source, translated]) => [translated, source]),
            ),
            ...frenchOverrides,
          };
  return dictionary[message] || (language === "ar" ? english[message as keyof typeof english] : undefined) || message;
}
