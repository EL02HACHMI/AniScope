import { animeSnapshot, escapeHTML } from "./seo.js";
import { verdictFor, type AnimeVerdict } from "./anime-verdict.js";
import { canonicalPathFor, resolveAnimeKey } from "./anime-url.js";
import {
  calculateTimeInvestment,
  formatLabel,
  formatMinutes,
} from "../src/shared/time-investment.js";
import type { Anime } from "../src/shared/types.js";

/**
 * Server-rendered comparison pages. Every number comes from the same
 * deterministic pipeline as the API and the classic detail page; nothing is
 * invented for the crawler.
 */

type Contender = {
  slug: string;
  path: string;
  anime: Anime;
  verdict: AnimeVerdict;
};

export type CompareSEO = {
  title: string;
  description: string;
  canonical: string;
  indexable: boolean;
  html: string;
  head: string;
  bootstrap: string;
  image?: string;
  imageAlt: string;
  keywords: string;
  redirect?: string;
};

const json = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

function metric(value: number | null, scale: number) {
  if (value === null || !Number.isFinite(value)) return "Not enough data";
  return `${Number(value.toFixed(1))}/${scale}`;
}

function verdictText(contender: Contender) {
  const { worth, evaluation } = contender.verdict;
  if (worth.score === null) return `${worth.verdict.label}. ${worth.verdict.explanation}`;
  return `${worth.verdict.label} · ${Math.round(worth.score)}/100. ${worth.verdict.explanation} Based on ${evaluation.usableReviews} usable reviews.`;
}

function timeOf(contender: Contender) {
  return calculateTimeInvestment(contender.anime);
}

function timeText(contender: Contender) {
  const time = timeOf(contender);
  if (time.totalMinutes === null) {
    return time.episodes
      ? `${time.episodes} episodes; the per-episode runtime is not supplied by the source.`
      : "Total runtime is not supplied by the source.";
  }
  const estimate = time.minutesEstimate
    ? ` Estimated from a typical ${formatLabel(time.format)} length.`
    : "";
  const films =
    time.featureFilms !== null
      ? ` (${time.featureFilms} two-hour films)`
      : "";
  return `${formatMinutes(time.totalMinutes)}${films}.${estimate}`;
}

type Row = {
  group: "signal" | "criterion";
  label: string;
  a: number | null;
  b: number | null;
  scale: number;
};

function rowsFor(a: Contender, b: Contender): Row[] {
  const rows: Row[] = [];
  for (const signal of a.verdict.worth.signals) {
    rows.push({
      group: "signal",
      label: signal.label,
      a: signal.score,
      b: b.verdict.worth.signals.find((row) => row.key === signal.key)?.score ?? null,
      scale: 100,
    });
  }
  for (const criterion of a.verdict.evaluation.criteria) {
    rows.push({
      group: "criterion",
      label: criterion.shortLabel,
      a: criterion.score,
      b:
        b.verdict.evaluation.criteria.find((row) => row.key === criterion.key)
          ?.score ?? null,
      scale: 10,
    });
  }
  return rows;
}

function winnerOf(a: number | null, b: number | null) {
  if (a === null || b === null) return "none" as const;
  if (a === b) return "draw" as const;
  return a > b ? ("a" as const) : ("b" as const);
}

function tally(rows: Row[]) {
  let a = 0;
  let b = 0;
  let draws = 0;
  for (const row of rows) {
    const winner = winnerOf(row.a, row.b);
    if (winner === "a") a += 1;
    else if (winner === "b") b += 1;
    else if (winner === "draw") draws += 1;
  }
  return { a, b, draws };
}

function shortAnswer(a: Contender, b: Contender, rows: Row[]) {
  const { a: winsA, b: winsB, draws } = tally(rows);
  const scoreA = a.verdict.worth.score;
  const scoreB = b.verdict.worth.score;
  const nameA = a.anime.title;
  const nameB = b.anime.title;
  const unavailable = rows.length - winsA - winsB - draws;
  const rounds = `Scored rounds: ${nameA} ${winsA}, ${nameB} ${winsB}, ${draws} ties; ${unavailable} metrics unavailable.`;
  if (scoreA !== null && scoreB !== null) {
    const gap = Math.abs(scoreA - scoreB);
    if (gap < 3)
      return `${nameA} and ${nameB} are close on the AniWorth score (${Math.round(
        scoreA,
      )}/100 against ${Math.round(scoreB)}/100). ${rounds}`;
    const leader = scoreA > scoreB ? a : b;
    const trailer = scoreA > scoreB ? b : a;
    return `${leader.anime.title} leads on the AniWorth score (${Math.round(
      Math.max(scoreA, scoreB),
    )}/100 against ${Math.round(
      Math.min(scoreA, scoreB),
    )}/100). ${rounds} ${
      leader.verdict.worth.verdict.label
    } for ${leader.anime.title}; ${trailer.verdict.worth.verdict.label.toLowerCase()} for ${
      trailer.anime.title
    }.`;
  }
  if (scoreA !== null || scoreB !== null) {
    const known = scoreA !== null ? a : b;
    const other = scoreA !== null ? b : a;
    return `${known.anime.title} has enough evidence for a score (${Math.round(
      known.verdict.worth.score!,
    )}/100); ${other.anime.title} does not yet have enough supported signals for a score. ${rounds}`;
  }
  return `Neither title has enough supported signals for a scored verdict yet. The comparison below shows only the signals that are actually supported by evidence. ${rounds}`;
}

function renderTable(rows: Row[]) {
  const e = escapeHTML;
  return `<table class="seo-compare-table"><caption>Criteria and signals compared on the same evidence</caption><thead><tr><th scope="col">Metric</th><th scope="col">A</th><th scope="col">B</th><th scope="col">Round</th></tr></thead><tbody>${rows
    .map((row) => {
      const winner = winnerOf(row.a, row.b);
      const round =
        winner === "none"
          ? "Not enough data"
          : winner === "draw"
            ? "Tie"
            : winner === "a"
              ? "A"
              : "B";
      return `<tr><th scope="row">${e(row.group === "signal" ? `${row.label} (signal)` : row.label)}</th><td>${e(metric(row.a, row.scale))}</td><td>${e(metric(row.b, row.scale))}</td><td>${e(round)}</td></tr>`;
    })
    .join("")}</tbody></table>`;
}

function faqEntries(a: Contender, b: Contender, rows: Row[]) {
  const nameA = a.anime.title;
  const nameB = b.anime.title;
  const better = shortAnswer(a, b, rows);
  const timeA = timeOf(a);
  const timeB = timeOf(b);
  const shorter =
    timeA.totalMinutes !== null && timeB.totalMinutes !== null
      ? timeA.totalMinutes === timeB.totalMinutes
        ? `Both take about the same time: ${formatMinutes(timeA.totalMinutes)}.`
        : `${timeA.totalMinutes < timeB.totalMinutes ? nameA : nameB} is shorter: ${formatMinutes(
            Math.min(timeA.totalMinutes, timeB.totalMinutes),
          )} against ${formatMinutes(
            Math.max(timeA.totalMinutes, timeB.totalMinutes),
          )}.`
      : `Total runtime is not supplied for at least one of the two titles.`;
  return [
    {
      question: `Is ${nameA} or ${nameB} better?`,
      answer: better,
    },
    {
      question: `Which is shorter, ${nameA} or ${nameB}?`,
      answer: shorter + (
        timeA.totalMinutes !== null && timeB.totalMinutes !== null &&
        (timeA.minutesEstimate || timeB.minutesEstimate)
          ? " This comparison includes an estimated runtime based on typical episode lengths."
          : ""
      ),
    },
    {
      question: `Is ${nameA} worth watching?`,
      answer: verdictText(a),
    },
    {
      question: `Is ${nameB} worth watching?`,
      answer: verdictText(b),
    },
  ];
}

function clip(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const boundary = cut.lastIndexOf(" ");
  return `${(boundary > max * 0.6 ? cut.slice(0, boundary) : cut).trimEnd()}…`;
}

export async function compareSEO(
  rawA: string,
  rawB: string,
  origin: string,
): Promise<CompareSEO> {
  const [keyA, keyB] = await Promise.all([
    resolveAnimeKey(rawA),
    resolveAnimeKey(rawB),
  ]);
  const [snapshotA, snapshotB] = await Promise.all([
    animeSnapshot(keyA),
    animeSnapshot(keyB),
  ]);
  const [verdictA, verdictB] = await Promise.all([
    verdictFor(keyA, snapshotA.anime, snapshotA.reviews.items, {
      sourceFailed: snapshotA.reviews.warnings.length > 0,
      allowAI: true,
    }),
    verdictFor(keyB, snapshotB.anime, snapshotB.reviews.items, {
      sourceFailed: snapshotB.reviews.warnings.length > 0,
      allowAI: true,
    }),
  ]);
  const [pathA, pathB] = await Promise.all([
    canonicalPathFor(snapshotA.anime),
    canonicalPathFor(snapshotB.anime),
  ]);
  const a: Contender = {
    slug: pathA.replace(/^\/anime\//, ""),
    path: pathA,
    anime: snapshotA.anime,
    verdict: verdictA,
  };
  const b: Contender = {
    slug: pathB.replace(/^\/anime\//, ""),
    path: pathB,
    anime: snapshotB.anime,
    verdict: verdictB,
  };
  const canonicalPath = `/compare/${encodeURIComponent(a.slug)}-vs-${encodeURIComponent(b.slug)}`;
  const canonical = new URL(canonicalPath, origin).href;
  const requested = `/compare/${encodeURIComponent(rawA)}-vs-${encodeURIComponent(rawB)}`;
  const redirect =
    requested === canonicalPath
      ? undefined
      : canonicalPath;
  const rows = rowsFor(a, b);
  const totals = tally(rows);
  const e = escapeHTML;
  const title = `${a.anime.title} vs ${b.anime.title}: which is worth watching? | AniWorth`;
  const answer = shortAnswer(a, b, rows);
  const description = clip(answer, 155);
  const faq = faqEntries(a, b, rows);
  const faqStructured = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: { "@type": "Answer", text: entry.answer },
    })),
  };
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: new URL("/", origin).href,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Anime vs Anime",
        item: new URL("/compare", origin).href,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: `${a.anime.title} vs ${b.anime.title}`,
        item: canonical,
      },
    ],
  };

  const html = `<main class="container page seo-compare">
<a href="${e(new URL("/", origin).href)}">AniWorth</a>
<h1>${e(a.anime.title)} vs ${e(b.anime.title)}: which should you watch?</h1>
<p>${e(answer)}</p>
<section aria-labelledby="scoreboard"><h2 id="scoreboard">Scoreboard</h2>
<p><strong>${e(a.anime.title)}</strong>: ${
    a.verdict.worth.score === null
      ? "not enough data"
      : `${Math.round(a.verdict.worth.score)}/100, ${e(a.verdict.worth.verdict.label)}`
  } · ${totals.a} rounds won</p>
<p><strong>${e(b.anime.title)}</strong>: ${
    b.verdict.worth.score === null
      ? "not enough data"
      : `${Math.round(b.verdict.worth.score)}/100, ${e(b.verdict.worth.verdict.label)}`
  } · ${totals.b} rounds won</p>
<p>${totals.draws} ties. Rounds are awarded only when both titles have a sourced value for the same metric.</p>
</section>
${renderTable(rows)}
<section aria-labelledby="verdicts"><h2 id="verdicts">Verdicts</h2>
<h3>Is ${e(a.anime.title)} worth watching?</h3><p>${e(verdictText(a))}</p>
<h3>Is ${e(b.anime.title)} worth watching?</h3><p>${e(verdictText(b))}</p>
</section>
<section aria-labelledby="time"><h2 id="time">Time investment</h2>
<p>${e(a.anime.title)}: ${e(timeText(a))}</p>
<p>${e(b.anime.title)}: ${e(timeText(b))}</p>
</section>
<section aria-labelledby="faq"><h2 id="faq">Questions people ask</h2>
${faq
  .map((entry) => `<h3>${e(entry.question)}</h3><p>${e(entry.answer)}</p>`)
  .join("")}
</section>
<section aria-labelledby="links"><h2 id="links">Keep exploring</h2>
<p><a href="${e(new URL(a.path, origin).href)}">${e(
    a.anime.title,
  )} full verdict</a> · <a href="${e(new URL(b.path, origin).href)}">${e(
    b.anime.title,
  )} full verdict</a> · <a href="${e(
    new URL("/compare", origin).href,
  )}">All comparisons</a></p>
</section>
</main>`;

  const bootstrap = {
    [`/anime/${a.slug}`]: { ...snapshotA.anime, publicPath: a.path },
    [`/anime/${b.slug}`]: { ...snapshotB.anime, publicPath: b.path },
    [`/anime/${a.slug}/evaluation`]: {
      ...verdictA.evaluation,
      decision: verdictA.decision,
      worth: verdictA.worth,
    },
    [`/anime/${b.slug}/evaluation`]: {
      ...verdictB.evaluation,
      decision: verdictB.decision,
      worth: verdictB.worth,
    },
  };

  return {
    title,
    description,
    canonical,
    indexable: Boolean(a.anime.poster && b.anime.poster),
    html,
    head: `<script type="application/ld+json">${json(
      faqStructured,
    )}</script><script type="application/ld+json">${json(breadcrumbs)}</script>`,
    bootstrap: `<script type="application/json" id="aniworth-data">${json(
      bootstrap,
    )}</script>`,
    image: a.anime.poster || b.anime.poster || undefined,
    imageAlt: `${a.anime.title} and ${b.anime.title} compared on AniWorth`,
    keywords: [
      `${a.anime.title} vs ${b.anime.title}`,
      `${a.anime.title} or ${b.anime.title}`,
      `is ${a.anime.title} worth watching`,
      `is ${b.anime.title} worth watching`,
      "anime comparison",
    ].join(", "),
    redirect,
  };
}
