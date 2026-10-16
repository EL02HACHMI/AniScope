import { requestLanguage, serverMessage } from "./localization.js";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import fastifyStatic from "@fastify/static";
import { buildApp } from "./app.js";
import { env } from "./config.js";
import { db } from "./db.js";
const app = await buildApp();
const root = resolve("dist/client");
const xml = (x: string) =>
  x.replace(
    /[<>&"']/g,
    (c) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[c]!,
  );
app.get("/robots.txt", async (_req, reply) =>
  reply
    .type("text/plain")
    .send(
      `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /account\nDisallow: /search\nSitemap: ${env.PUBLIC_URL}/sitemap.xml`,
    ),
);
app.get("/sitemap.xml", async (_req, reply) =>
  reply
    .type("application/xml")
    .send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/", "/discover", "/about", "/sources", "/methodology"].map((p) => `<url><loc>${xml(env.PUBLIC_URL + p)}</loc></url>`).join("")}</urlset>`,
    ),
);
if (existsSync(root)) {
  await app.register(fastifyStatic, { root, wildcard: false, index: false });
  app.setNotFoundHandler(async (req, reply) => {
    if (req.url.startsWith("/api/"))
      return reply
        .code(404)
        .send({ error: { code: "NOT_FOUND", message: "Route introuvable." } });
    if (
      req.url.split("?")[0].includes(".") ||
      !req.headers.accept?.includes("text/html")
    )
      return reply.code(404).send("Not found");
    let html = readFileSync(resolve(root, "index.html"), "utf8");
    const path = req.url.split("?")[0];
    const language = requestLanguage(req.url);
    const local = (message: string) => serverMessage(message, language);
    const pageUrl =
      env.PUBLIC_URL + path + (language === "fr" ? "" : "?lang=" + language);
    reply.header("Content-Language", language);
    const titles: Record<string, string> = {
      "/": local("AniWorth — Cet anime vaut-il votre temps ?"),
      "/discover": local("Explorer les anime — AniWorth"),
      "/about": local("À propos") + " — AniWorth",
      "/sources": local("Sources et état du service") + " — AniWorth",
      "/methodology": local("Méthodologie IA") + " — AniWorth",
      "/privacy": local("Politique de confidentialité") + " — AniWorth",
      "/terms": local("Conditions d’utilisation") + " — AniWorth",
      "/account": local("Ma liste et mon compte — AniWorth"),
    };
    const title = titles[path] || "AniWorth";
    const indexable = [
      "/",
      "/discover",
      "/about",
      "/sources",
      "/methodology",
    ].includes(path);
    const description = local(
      "Explorez les avis du public, découvrez des notes sourcées et trouvez votre prochain anime.",
    );
    const noScript = local(
      "AniWorth présente des notes identifiées par source, des avis accessibles et des analyses limitées à leur échantillon. Aucun avis ni score n’est inventé. Activez JavaScript pour rechercher et explorer les anime.",
    );
    const alternates = ["fr", "en", "ar"]
      .map(
        (code) =>
          `<link rel="alternate" hreflang="${code}" href="${xml(env.PUBLIC_URL + path + (code === "fr" ? "" : "?lang=" + code))}"/>`,
      )
      .join("");
    const known =
      path in titles ||
      ["/search", "/account", "/privacy", "/terms"].includes(path) ||
      /^\/anime\/(anilist|myanimelist|jikan|tenrai):[1-9]\d{0,8}$/.test(path);
    if (!known) reply.code(404);
    const structuredData =
      path === "/"
        ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: "AniWorth", url: pageUrl, inLanguage: language }).replace(/</g, "\\u003c")}</script>`
        : "";
    html = html
      .replace(
        '<html lang="fr">',
        `<html lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}">`,
      )
      .replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/?\s*>/,
        `<meta name="description" content="${xml(description)}"/>`,
      )
      .replace(
        '<div id="root"></div>',
        `<div id="root"></div><noscript><main><h1>${xml(title)}</h1><p>${xml(noScript)}</p><a href="/sources?lang=${language}">${local("Sources")}</a> · <a href="/methodology?lang=${language}">${local("Méthodologie IA")}</a></main></noscript>`,
      )
      .replace(/<title>.*?<\/title>/, `<title>${xml(title)}</title>`)
      .replace(
        "</head>",
        `${structuredData}${alternates}<link rel="canonical" href="${xml(pageUrl)}"/><meta property="og:title" content="${xml(title)}"/><meta property="og:type" content="website"/><meta property="og:description" content="${xml(description)}"/>${!indexable ? '<meta name="robots" content="noindex,follow"/>' : ""}</head>`,
      );
    return reply.type("text/html").send(html);
  });
}
await app.listen({ port: env.PORT, host: env.HOST });
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, async () => {
    await app.close();
    await db.$disconnect();
    process.exit(0);
  });
