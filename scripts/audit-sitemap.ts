export {};

/**
 * Checks that every URL advertised in the sitemap is served directly, without
 * a redirect. A sitemap full of 301s wastes crawl budget and Search Console
 * reports those pages as "Page with redirect" instead of indexing them.
 *
 * Usage:
 *   npm run seo:audit
 *   npm run seo:audit -- --base https://staging.example.com
 *   npm run seo:audit -- --concurrency 3 --limit 200
 */
const argValue = (name: string) => {
  const inline = process.argv.find((value) => value.startsWith(`--${name}=`));
  if (inline) return inline.slice(name.length + 3);
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
};
const base = (
  argValue("base") ||
  process.env.PUBLIC_URL ||
  "https://aniworth.com"
).replace(/\/+$/, "");
const concurrency = Math.max(1, Number(argValue("concurrency") || 4));
const limitArg = argValue("limit");
const limit = limitArg ? Math.max(1, Number(limitArg)) : Infinity;
const familyFilter = argValue("family");
const spread = process.argv.includes("--spread");

type Result = {
  url: string;
  family: string;
  status: number;
  location: string | null;
  ms: number;
};

const decode = (value: string) =>
  value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");

const locs = (xml: string) =>
  [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => decode(match[1]!));

/** Keep the path but audit against --base, so staging works the same way. */
const rebase = (value: string) => {
  try {
    const url = new URL(value);
    return base + url.pathname + url.search;
  } catch {
    return value;
  }
};

async function text(url: string) {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(`${url} responded ${response.status}`);
  return response.text();
}

async function check(url: string, family: string): Promise<Result> {
  const started = Date.now();
  try {
    let response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(20_000),
      headers: { "user-agent": "AniWorthSitemapAudit/1.0" },
    });
    // Some hosts answer HEAD with 405; retry those with GET.
    if (response.status === 405)
      response = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(20_000),
        headers: { "user-agent": "AniWorthSitemapAudit/1.0" },
      });
    return {
      url,
      family,
      status: response.status,
      location: response.headers.get("location"),
      ms: Date.now() - started,
    };
  } catch (error) {
    return {
      url,
      family,
      status: 0,
      location: String(error).slice(0, 120),
      ms: Date.now() - started,
    };
  }
}

async function main() {
  console.log(`auditing ${base} (limit ${limit === Infinity ? "all" : limit}, concurrency ${concurrency})`);
  const index = await text(`${base}/sitemap.xml`);
  const families = locs(index).map(rebase);
  console.log(`sitemap index: ${families.length} file(s)`);
  const targets: Array<{ url: string; family: string }> = [];
  for (const familyURL of families) {
    const family = familyURL.split("/").pop() || familyURL;
    const xml = await text(familyURL);
    const rows = locs(xml);
    console.log(`  ${family}: ${rows.length} url(s)`);
    if (familyFilter && !family.includes(familyFilter)) continue;
    for (const url of rows) targets.push({ url: rebase(url), family });
  }
  let picked = targets.slice(0, limit);
  if (spread && limit !== Infinity && targets.length > limit) {
    const step = targets.length / limit;
    picked = Array.from({ length: limit }, (_, index) => targets[Math.floor(index * step)]!);
  }
  const selected = picked;
  console.log(`checking ${selected.length} url(s)...`);

  const results: Result[] = [];
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, selected.length) }, async () => {
      while (cursor < selected.length) {
        const target = selected[cursor++]!;
        results.push(await check(target.url, target.family));
      }
    }),
  );

  const byFamily = new Map<string, Result[]>();
  for (const result of results) {
    const rows = byFamily.get(result.family) || [];
    rows.push(result);
    byFamily.set(result.family, rows);
  }
  const summary = [...byFamily.entries()].map(([family, rows]) => ({
    family,
    total: rows.length,
    ok: rows.filter((row) => row.status === 200).length,
    redirects: rows.filter((row) => row.status >= 300 && row.status < 400).length,
    errors: rows.filter((row) => row.status === 0 || row.status >= 400).length,
    slow: rows.filter((row) => row.status === 200 && row.ms > 2000).length,
    medianMs: rows
      .map((row) => row.ms)
      .sort((a, b) => a - b)[Math.floor(rows.length / 2)],
  }));

  const redirects = results.filter(
    (row) => row.status >= 300 && row.status < 400,
  );
  const errors = results.filter((row) => row.status === 0 || row.status >= 400);
  console.log(JSON.stringify({ base, checked: results.length, summary }, null, 2));
  if (redirects.length) {
    console.log(`\n${redirects.length} redirect(s), first 10:`);
    for (const row of redirects.slice(0, 10))
      console.log(`  ${row.status} ${row.url} -> ${row.location}`);
  }
  if (errors.length) {
    console.log(`\n${errors.length} error(s), first 10:`);
    for (const row of errors.slice(0, 10))
      console.log(`  ${row.status} ${row.url} ${row.location || ""}`);
  }
  if (redirects.length || errors.length) process.exitCode = 1;
  // Undici keeps keep-alive sockets open; exit explicitly so CI does not hang.
  process.exit(process.exitCode ?? 0);
}

await main();
