import english from "../src/locales/en.json" with { type: "json" };
export type Language = "en";
export function requestLanguage(_url: string): Language {
  return "en";
}
export function serverMessage(message: string, language: Language): string {
  const dictionary: Record<string, string> = english;
  return language === "en" ? dictionary[message] || message : message;
}
