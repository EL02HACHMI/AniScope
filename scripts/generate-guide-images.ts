import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { guides } from "../src/shared/guides";

const palettes = [
  ["#170f1f", "#35172e", "#ff7048", "#ffc38f"],
  ["#0c1d24", "#173c42", "#5ad7c5", "#ffd166"],
  ["#14131f", "#252144", "#8d8cff", "#ff9d7a"],
  ["#1d120f", "#432019", "#ff9e57", "#f7d08a"],
  ["#101b16", "#1d3c2f", "#7ee0a3", "#d9f99d"],
  ["#17121f", "#3a1e3c", "#e879f9", "#fbcfe8"],
  ["#0f172a", "#1e3a5f", "#60a5fa", "#f8fafc"],
  ["#1a1010", "#4a1d1d", "#f87171", "#fde68a"],
];

const escapeXML = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

function wrap(text: string, max = 26) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (!line) {
      line = word;
    } else if ((line + " " + word).length <= max) {
      line += " " + word;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function art(index: number, title: string, picks: number, updated: string, showText = true) {
  const [bg, bg2, accent, light] = palettes[index % palettes.length]!;
  const lines = wrap(title.replace(/^Anime like /, "Anime like\n").replace(/\n/g, " "));
  const fontSize = lines.length > 3 ? 58 : lines.length > 2 ? 68 : 78;
  const startY = 210;
  const titleLines = showText
    ? lines
        .map(
          (line, i) =>
            `<text x="76" y="${startY + i * (fontSize + 10)}" fill="${light}" font-family="Georgia, 'Times New Roman', serif" font-size="${fontSize}" font-weight="700" letter-spacing="-2">${escapeXML(line)}</text>`,
        )
        .join("")
    : "";
  const variant = index % 4;
  const shapes =
    variant === 0
      ? `<circle cx="1040" cy="120" r="220" fill="${accent}" fill-opacity=".16"/><circle cx="1040" cy="120" r="150" fill="none" stroke="${light}" stroke-opacity=".2" stroke-width="1"/><path d="M760 630C860 470 1090 430 1200 520V630Z" fill="${accent}" fill-opacity=".22"/>`
      : variant === 1
        ? `<path d="M720 0H1200V430C1050 390 900 280 820 120Z" fill="${accent}" fill-opacity=".18"/><path d="M840 0V330M920 0V390M1000 0V430" stroke="${light}" stroke-opacity=".14"/><circle cx="1040" cy="460" r="130" fill="none" stroke="${accent}" stroke-opacity=".45" stroke-width="2"/>`
        : variant === 2
          ? `<circle cx="950" cy="310" r="270" fill="none" stroke="${accent}" stroke-opacity=".36" stroke-width="2"/><circle cx="950" cy="310" r="190" fill="none" stroke="${light}" stroke-opacity=".14"/><circle cx="950" cy="310" r="70" fill="${accent}" fill-opacity=".18"/><path d="M0 500L560 0" stroke="${light}" stroke-opacity=".08" stroke-width="80"/>`
          : `<path d="M760 630L1040 210L1200 340V630Z" fill="${accent}" fill-opacity=".17"/><path d="M860 630L1120 250" stroke="${light}" stroke-opacity=".18" stroke-width="2"/><circle cx="780" cy="130" r="12" fill="${accent}"/><circle cx="850" cy="90" r="7" fill="${light}" fill-opacity=".55"/><circle cx="940" cy="150" r="5" fill="${accent}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" ${showText ? 'role="img" aria-labelledby="guide-title"' : 'aria-hidden="true"'}>
  ${showText ? `<title id="guide-title">${escapeXML(title)}</title>` : ""}
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bg}"/>
      <stop offset="1" stop-color="${bg2}"/>
    </linearGradient>
    <radialGradient id="glow" cx=".8" cy=".2" r=".7">
      <stop offset="0" stop-color="${accent}" stop-opacity=".28"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0H0V48" fill="none" stroke="#ffffff" stroke-opacity=".045"/>
    </pattern>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  ${shapes}
  ${showText ? `<rect x="76" y="92" width="28" height="3" rx="1.5" fill="${accent}"/>
  <text x="120" y="100" fill="${light}" fill-opacity=".7" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" letter-spacing="4">ANIWORTH / GUIDE</text>
  ${titleLines}
  <text x="76" y="560" fill="${light}" fill-opacity=".55" font-family="Arial, Helvetica, sans-serif" font-size="14" letter-spacing="3">${picks ? `${picks} PICKS` : "FIELD GUIDE"} · UPDATED ${escapeXML(updated.slice(0, 4))}</text>
  <text x="1124" y="560" fill="${accent}" font-family="Arial, Helvetica, sans-serif" font-size="14" font-weight="700" letter-spacing="3" text-anchor="end">ANIWORTH.COM</text>` : ""}
  <rect x="0" y="626" width="1200" height="4" fill="${accent}"/>
</svg>
`;
}

const directory = resolve("public/guides");
const backgrounds = resolve(directory, "backgrounds");
const force = process.argv.includes("--force");
mkdirSync(directory, { recursive: true });
mkdirSync(backgrounds, { recursive: true });
let written = 0;
for (const [index, guide] of guides.entries()) {
  const picks = guide.sections.flatMap((section) => section.picks ?? []).length;
  const hero = resolve(directory, `${guide.slug}.svg`);
  if (force || !existsSync(hero)) {
    writeFileSync(
      hero,
      art(index, guide.title, picks, guide.updated),
      "utf8",
    );
    written += 1;
  }
  const background = resolve(backgrounds, `${guide.slug}.svg`);
  if (!existsSync(background)) {
    writeFileSync(
      background,
      art(index, guide.title, picks, guide.updated, false),
      "utf8",
    );
  }
}
console.log(
  `Generated ${written} missing guide image${written === 1 ? "" : "s"} in ${directory}`,
);
