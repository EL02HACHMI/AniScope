import { useSyncExternalStore } from "react";
import english from "./locales/en.json";
import arabic from "./locales/ar.json";
export const locales = ["fr", "en", "ar"] as const;
export type Locale = (typeof locales)[number];
export const localeNames: Record<Locale, string> = {
  fr: "Français",
  en: "English",
  ar: "العربية",
};
export const isLocale = (value: string | null): value is Locale =>
  locales.includes(value as Locale);
function initialLocale(): Locale {
  if (typeof window === "undefined") return "fr";
  try {
    const query = new URLSearchParams(window.location.search).get("lang");
    if (isLocale(query)) {
      try {
        localStorage.setItem("aniscope.language", query);
      } catch {
        /* Query language still applies without storage. */
      }
      return query;
    }
    const saved = localStorage.getItem("aniscope.language");
    return isLocale(saved) ? saved : "fr";
  } catch {
    return "fr";
  }
}
export let locale: Locale = initialLocale();
const listeners = new Set<() => void>();
const dictionaries: Record<"en" | "ar", Record<string, string>> = {
  en: english,
  ar: arabic,
};
export const intlLocale = () =>
  ({ fr: "fr-FR", en: "en-GB", ar: "ar" })[locale];
function documentLanguage() {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
}
documentLanguage();
export function setLocale(next: Locale) {
  if (!isLocale(next) || next === locale) return;
  locale = next;
  try {
    localStorage.setItem("aniscope.language", next);
  } catch {
    /* Preference still works when browser storage is disabled. */
  }
  documentLanguage();
  listeners.forEach((listener) => listener());
}
export function useLocale() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => locale,
    () => "fr" as Locale,
  );
}
const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patterns = Object.keys(english)
  .filter((key) => /\{\d+\}/.test(key))
  .map((key) => ({
    key,
    pattern: new RegExp(
      "^" +
        key
          .split(/(\{\d+\})/)
          .map((part) => (/^\{\d+\}$/.test(part) ? "(.*?)" : escapeRegex(part)))
          .join("") +
        "$",
    ),
    slots: [...key.matchAll(/\{(\d+)\}/g)].map((match) => Number(match[1])),
  }));
export function tr(message: string, values?: unknown[]): string {
  const providerError =
    !values && message.match(/^(anilist|myanimelist|jikan|tenrai) : (.+)$/s);
  if (providerError)
    return (
      {
        anilist: "AniList",
        myanimelist: "MyAnimeList",
        jikan: "Jikan",
        tenrai: "Tenrai",
      }[providerError[1] as "anilist" | "myanimelist" | "jikan" | "tenrai"] +
      " : " +
      tr(providerError[2])
    );
  if (message.startsWith("Genres en commun : ") && !values) {
    const match = message.match(
      /^Genres en commun : (.+)\. Similarité de métadonnées, sans personnalisation\.$/,
    );
    if (match)
      return tr(
        "Genres en commun : {0}. Similarité de métadonnées, sans personnalisation.",
        [
          match[1]
            .split(", ")
            .map((genre) => tr(genre))
            .join(", "),
        ],
      );
  }
  let key = message;
  let argumentsToUse = values;
  if (locale !== "fr" && !(key in dictionaries[locale]) && !values) {
    for (const candidate of patterns) {
      const match = message.match(candidate.pattern);
      if (match) {
        key = candidate.key;
        argumentsToUse = [];
        candidate.slots.forEach((slot, i) => {
          argumentsToUse![slot] = match[i + 1];
        });
        break;
      }
    }
  }
  const translated = locale === "fr" ? key : dictionaries[locale][key] || key;
  return argumentsToUse
    ? translated.replace(/\{(\d+)\}/g, (match, index) =>
        String(argumentsToUse![Number(index)] ?? match),
      )
    : translated;
}
const navigation = {
  home: "Accueil",
  discover: "Explorer",
  approach: "Notre approche",
  watchlist: "Ma liste",
  sources: "Sources",
  privacy: "Confidentialité",
  terms: "Conditions",
};
export const t = (key: keyof typeof navigation) => tr(navigation[key]);
