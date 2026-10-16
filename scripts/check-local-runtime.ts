import { strict as assert } from "node:assert";
import { randomBytes } from "node:crypto";
import { prepareDevelopmentDatabase } from "./local-database.js";

const local = await prepareDevelopmentDatabase();
Object.assign(process.env, local.environment, { PORT: "3003" });
const { buildApp } = await import("../server/app.js");
const { db } = await import("../server/db.js");
const app = await buildApp();
const base = "http://127.0.0.1:3003";
const email = `local-check-${randomBytes(12).toString("hex")}@example.invalid`;
const password = randomBytes(24).toString("hex");
let cookie = "";

async function request(path: string, method = "GET", payload?: unknown) {
  const response = await fetch(base + path, {
    method,
    headers: {
      origin: local.environment.CORS_ORIGIN!,
      ...(cookie ? { cookie } : {}),
      ...(payload ? { "content-type": "application/json" } : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  return response;
}

try {
  await app.listen({ port: 3003, host: "127.0.0.1" });
  const health = await request("/health/ready");
  assert.equal(health.status, 200, "health/ready");
  assert.equal((await health.json()).database, "connected");
  console.log("PASS real local PostgreSQL readiness over HTTP");

  const registered = await request("/api/v1/auth/register", "POST", {
    email,
    name: "Vérification locale temporaire",
    password,
  });
  assert.equal(registered.status, 201, "register");
  const login = await request("/api/v1/auth/login", "POST", {
    email,
    password,
  });
  assert.equal(login.status, 200, "login");
  const session = login.headers.get("set-cookie") || "";
  assert(session.includes("HttpOnly"), "HttpOnly session");
  cookie = session.split(";")[0];
  const me = await request("/api/v1/auth/me");
  assert.equal(me.status, 200, "authenticated profile");
  assert.equal((await me.json()).email, email);
  console.log("PASS registration, login and authenticated profile over HTTP");

  const preferences = await request("/api/v1/preferences", "PUT", {
    genres: ["Action"],
  });
  assert.equal(preferences.status, 200, "preferences write");
  assert.deepEqual(
    (await (await request("/api/v1/preferences")).json()).genres,
    ["Action"],
  );
  console.log("PASS persisted personal preferences over HTTP");

  // This must resolve through the real catalogue adapter; no fixture is inserted.
  const animeId = process.env.LOCAL_CHECK_ANIME_ID || "tenrai:16498";
  const detail = await request("/api/v1/anime/" + encodeURIComponent(animeId));
  assert.equal(detail.status, 200, "real anime metadata for watchlist");
  const anime = await detail.json();
  assert.equal(typeof anime.title, "string");
  assert(anime.title.length > 0);
  assert.equal(
    (await request("/api/v1/watchlist/" + encodeURIComponent(animeId), "PUT"))
      .status,
    200,
    "watchlist write",
  );
  const saved = await (await request("/api/v1/watchlist")).json();
  assert(saved.some((item: { animeId: string }) => item.animeId === animeId));
  assert.equal(
    (
      await request(
        "/api/v1/watchlist/" + encodeURIComponent(animeId),
        "DELETE",
      )
    ).status,
    200,
    "watchlist removal",
  );
  console.log(
    "PASS watchlist add/read/remove with real catalogue metadata over HTTP",
  );

  const submitted = await request("/api/v1/community/reviews", "POST", {
    animeId,
    rating: 8,
    text: "Vérification technique temporaire des avis AniWorth ; cet avis de contrôle sera immédiatement supprimé.",
    viewingStatus: "completed",
  });
  assert.equal(submitted.status, 201, "community review create");
  const posted = await submitted.json();
  const mine = await (await request("/api/v1/community/reviews/mine")).json();
  assert(mine.some((review: { id: string }) => review.id === posted.id));
  assert.equal(
    (
      await request("/api/v1/community/reviews/" + posted.id, "PUT", {
        rating: 7,
        text: "Vérification technique temporaire modifiée ; ce texte ne représente pas un avis réel et sera supprimé.",
        viewingStatus: "completed",
      })
    ).status,
    200,
    "community review update",
  );
  assert.equal(
    (await request("/api/v1/community/reviews/" + posted.id, "DELETE")).status,
    200,
    "community review delete",
  );
  console.log(
    "PASS community review create/read/update/delete; temporary content removed",
  );

  assert.equal((await request("/api/v1/auth/logout", "POST")).status, 200);
  assert.equal((await request("/api/v1/auth/me")).status, 401);
  console.log("PASS logout revokes the session");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Local check failed.");
  process.exitCode = 1;
} finally {
  // Delete this check's account and its sessions/preferences/watchlist, never other users.
  await db.user.deleteMany({ where: { email } });
  await app.close();
  await db.$disconnect();
  await local.stop();
}

process.exit(process.exitCode || 0);
