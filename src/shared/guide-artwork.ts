import type { Anime } from "./types.js";

const normalize = (title: string) => title.toLowerCase().replace(/[^a-z0-9]/g, "");

// Editorial short names and their catalogue titles, not fuzzy search matches.
const titleAliases: string[][] = [
  ["Frieren", "Frieren: Beyond Journey's End", "Sousou no Frieren"],
  ["Demon Slayer", "Demon Slayer: Kimetsu no Yaiba", "Kimetsu no Yaiba"],
  ["Code Geass", "Code Geass: Lelouch of the Rebellion", "Code Geass: Hangyaku no Lelouch"],
  ["Evangelion", "Neon Genesis Evangelion", "Shin Seiki Evangelion"],
  ["Re:Zero", "Re:ZERO -Starting Life in Another World-", "Re:Zero kara Hajimeru Isekai Seikatsu"],
  ["Kaguya-sama", "Kaguya-sama: Love is War", "Kaguya-sama wa Kokurasetai: Tensai-tachi no Renai Zunousen"],
  ["The Apothecary Diaries", "Kusuriya no Hitorigoto"],
  ["Delicious in Dungeon", "Dungeon Meshi"],
  ["Attack on Titan", "Shingeki no Kyojin"],
  ["My Hero Academia", "Boku no Hero Academia"],
  ["Your Lie in April", "Shigatsu wa Kimi no Uso"],
  ["Solo Leveling", "Ore dake Level Up na Ken"],
  ["Legend of the Galactic Heroes", "Ginga Eiyuu Densetsu"],
  ["Oshi no Ko", "[Oshi no Ko]"],
  ["You and I Are Polar Opposites", "Seihantai na Kimi to Boku"],
];

export function findGuideAnime(title: string, items: Anime[]): Anime | undefined {
  const normalized = normalize(title);
  const aliases = titleAliases.find((group) => group.some((alias) => normalize(alias) === normalized));
  const accepted = new Set([normalized, ...(aliases ?? []).map(normalize)]);
  return items.find((item) => [item.title, ...item.titles].some((candidate) => accepted.has(normalize(candidate))));
}
