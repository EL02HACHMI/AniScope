import english from "../src/locales/en.json" with { type: "json" };
import arabic from "../src/locales/ar.json" with { type: "json" };
export type Language = "fr" | "en" | "ar";
export function requestLanguage(url: string): Language {
  const value = new URL(url, "http://localhost").searchParams.get("lang");
  return value === "en" || value === "ar" ? value : "fr";
}
export function serverMessage(message: string, language: Language): string {
  if (language === "fr") return message;
  const dictionary: Record<string, string> =
    language === "en" ? english : arabic;
  return dictionary[message] || message;
}
