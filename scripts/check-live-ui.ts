import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

// Explicit live check: no routing interception, mocks, fixtures or seeded content.
const base = process.env.LIVE_UI_URL || "http://127.0.0.1:5173";
const output = resolve(".local", "release");
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const failures: string[] = [];
const requests: { path: string; status: number }[] = [];
const result: Record<string, unknown> = {
  checkedAt: new Date().toISOString(),
  mode: "real browser, real HTTP, no mocks",
};
page.on("pageerror", (error) => failures.push(error.message));
page.on("response", (response) => {
  const url = new URL(response.url());
  if (url.pathname.startsWith("/api/v1/"))
    requests.push({
      path: url.pathname + url.search,
      status: response.status(),
    });
});
try {
  await page.goto(base + "/?lang=fr");
  const search = page.getByRole("combobox", { name: "Rechercher un anime" });
  await search.fill("Attack on Titan");
  await expect(
    page.getByRole("option").filter({ hasText: "Attack on Titan" }).first(),
  ).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: resolve(output, "home-search.png") });
  await page
    .getByRole("option")
    .filter({ hasText: "Attack on Titan" })
    .first()
    .click();
  await expect(page).toHaveURL(/anime\/tenrai:16498/);
  await expect(
    page.getByRole("heading", { name: "Attack on Titan", exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".review").first()).toBeVisible({
    timeout: 30000,
  });
  await expect.poll(() => page.locator(".review").count()).toBeGreaterThan(0);
  const poster = page.locator(".detail-poster img");
  await expect
    .poll(() =>
      poster.evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
      ),
    )
    .toBe(true);
  await expect(page.locator(".sentiment-legend")).toContainText("Recommandés");
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  result.anime = "tenrai:16498";
  result.displayedReviews = await page.locator(".review").count();
  result.posterLoaded = true;
  await page.screenshot({
    path: resolve(output, "detail.png"),
    fullPage: true,
  });

  const summaryResponse = page.waitForResponse(
    (r) => r.url().endsWith("/editorial"),
    { timeout: 60000 },
  );
  await page
    .getByRole("button", { name: "Analyser les avis", exact: true })
    .click();
  const summary = await summaryResponse;
  expect(summary.status()).toBe(200);
  const analysis = await summary.json();
  await expect(page.locator(".ai-summary")).toBeVisible();
  result.analysis = {
    sampleSize: analysis.sample.analyzed,
    mode: analysis.mode,
    model: analysis.model,
    evidenceCount: analysis.evidence?.length,
  };

  await page
    .getByLabel("Vos goûts", { exact: true })
    .fill(
      "J’aime les aventures épiques et les personnages travaillés, mais je n’aime pas les scènes sanglantes.",
    );
  const affinityResponse = page.waitForResponse(
    (r) => r.url().endsWith("/affinity"),
    { timeout: 60000 },
  );
  await page
    .getByRole("button", { name: "Estimer mon affinité", exact: true })
    .click();
  const affinity = await affinityResponse;
  expect(affinity.status()).toBe(200);
  const prediction = await affinity.json();
  await expect(page.locator(".affinity-score")).toContainText("%");
  result.affinity = {
    percentage: prediction.percentage,
    sampleSize: prediction.sampleSize,
    evidenceCount: prediction.evidence.length,
    model: prediction.model,
  };

  await page.goto(base + "/search?q=ATTACK+ON+TITAN&page=2&lang=fr");
  await expect(page.locator(".anime-card").first()).toBeVisible({
    timeout: 30000,
  });
  result.searchPage2Results = await page.locator(".anime-card").count();
  await page.goto(base + "/discover?lang=en");
  await expect(page.locator(".anime-card").first()).toBeVisible({
    timeout: 30000,
  });
  result.catalogueResults = await page.locator(".anime-card").count();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/anime/tenrai:16498?lang=ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".review").first()).toBeVisible({
    timeout: 30000,
  });
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  result.arabicMobile = { rtl: true, horizontalOverflow: overflow };
  await page.screenshot({
    path: resolve(output, "arabic-mobile.png"),
    fullPage: true,
  });
  expect(failures).toEqual([]);
  const bad = requests.filter(
    (r) =>
      r.status >= 400 && !(r.path === "/api/v1/auth/me" && r.status === 401),
  );
  expect(bad).toEqual([]);
  result.requests = requests;
  result.pageErrors = failures;
  result.passed = true;
  await writeFile(
    resolve("docs", "LIVE_UI_VALIDATION.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  // Assertion snapshots may contain review authors/text: keep those out of logs.
  const message =
    error instanceof Error
      ? error.message.split("\n").slice(0, 4).join("\n")
      : "Live UI check failed";
  console.error(message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
