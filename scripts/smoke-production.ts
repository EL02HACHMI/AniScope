import { spawn } from "node:child_process";
import { strict as assert } from "node:assert";
const server = spawn(process.execPath, ["dist/server/server/index.js"], {
  stdio: ["ignore", "pipe", "pipe"],
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: "3002",
    HOST: "127.0.0.1",
    PUBLIC_URL: "https://aniscope.example.invalid",
    CORS_ORIGIN: "https://aniscope.example.invalid",
    AUTH_ENABLED: "false",
    DATABASE_URL: "",
    SESSION_SECRET: "TEST FIXTURE — production smoke secret with 32 chars",
    ANILIST_ENABLED: "false",
    MAL_ENABLED: "false",
    JIKAN_ENABLED: "false",
    KITSU_ENABLED: "false",
    TENRAI_ENABLED: "false",
    TRANSLATION_ENABLED: "false",
    AI_PROVIDER: "disabled",
  },
});
let output = "";
let healthFailure = "No successful health response was received.";
server.stdout.on("data", (chunk) => (output += chunk));
server.stderr.on("data", (chunk) => (output += chunk));
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try {
      const response = await fetch("http://127.0.0.1:3002/health");
      if (response.ok) {
        ready = true;
        break;
      }
      healthFailure = `Health endpoint returned HTTP ${response.status}: ${await response.text()}`;
    } catch (error) {
      healthFailure =
        error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert(
    ready,
    `Production server failed to start (${healthFailure}): ${output}`,
  );
  for (const path of [
    "/",
    "/discover",
    "/about",
    "/premium",
    "/support",
    "/api/docs/",
    "/api/docs/json",
    "/health",
    "/health/ready",
    "/robots.txt",
    "/sitemap.xml",
  ]) {
    const response = await fetch("http://127.0.0.1:3002" + path, {
      headers: { Accept: "text/html" },
    });
    assert.equal(response.status, 200, path);
    if (path === "/") {
      const html = await response.text();
      assert(html.includes('rel="canonical"'));
      assert(html.includes("<noscript>"));
      assert(response.headers.get("content-security-policy"));
    }
    console.log("PASS", path);
  }
  const robots = await fetch("http://127.0.0.1:3002/robots.txt");
  const robotsBody = await robots.text();
  assert(robotsBody.includes("User-agent: *\nAllow: /"));
  assert(robotsBody.includes("Disallow: /api/"));
  assert(
    robotsBody.includes(
      "Sitemap: https://aniscope.example.invalid/sitemap.xml",
    ),
  );
  console.log("PASS robots.txt");
  for (const language of ["en"]) {
    const response = await fetch("http://127.0.0.1:3002/?lang=" + language, {
      headers: { Accept: "text/html" },
    });
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-language"), language);
    assert(
      html.includes(
        `lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}"`,
      ),
    );
    assert(html.includes(`hreflang="${language}"`));
    assert(
      html.includes("AniWorth — Anime reviews, ratings and recommendations"),
    );
    console.log("PASS initial language metadata", language);
  }
  const dottedSearch = await fetch(
    "http://127.0.0.1:3002/search?q=Test.Title",
    { headers: { Accept: "text/html" } },
  );
  assert.equal(dottedSearch.status, 200);
  const missing = await fetch("http://127.0.0.1:3002/missing", {
    headers: { Accept: "text/html" },
  });
  assert.equal(missing.status, 404);
  console.log("PASS unknown route 404");
} finally {
  server.kill("SIGTERM");
}
