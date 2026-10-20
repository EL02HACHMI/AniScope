import { tr, intlLocale } from "../i18n";
export const number = (value: number, maximumFractionDigits = 1) =>
  value.toLocaleString(intlLocale(), { maximumFractionDigits });
export const compact = (value: number) =>
  value.toLocaleString(intlLocale(), {
    notation: "compact",
    maximumFractionDigits: 1,
  });
export const date = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString(intlLocale())
    : tr("Date inconnue");
export const source = (value: string) =>
  value === "anilist"
    ? "AniList"
    : value === "community"
      ? "AniWorth"
      : value === "myanimelist"
        ? "MyAnimeList"
        : value === "tenrai"
          ? tr("MyAnimeList via Tenrai")
          : value === "kitsu"
            ? "Kitsu"
          : tr("MyAnimeList via Jikan");
export const category = (value: string) =>
  ({
    positive: tr("Recommandé"),
    mixed: tr("Avis partagé"),
    negative: tr("Non recommandé"),
    unclassified: tr("Non classés"),
  })[value] || value;
