import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "./config.js";

export const rouletteUsageCookie = "aniworth_roulette_usage";
export const rouletteFreePeriodMs = 7 * 24 * 60 * 60 * 1000;
const sessionIdPattern = /^[a-f0-9]{36}$/;

export interface RouletteUsage {
  usedAt: number;
  sessionId: string;
}

export function createRouletteSessionId() {
  return randomBytes(18).toString("hex");
}

function signature(usedAt: number, sessionId: string, secret: string) {
  return createHmac("sha256", secret)
    .update(`aniworth:roulette:v1:${usedAt}:${sessionId}`)
    .digest("hex");
}

export function signRouletteUsage(
  usage: RouletteUsage,
  secret = env.SESSION_SECRET,
) {
  if (!Number.isSafeInteger(usage.usedAt) || !sessionIdPattern.test(usage.sessionId))
    throw new Error("Invalid roulette usage record");
  const payload = `${usage.usedAt}.${usage.sessionId}`;
  return `${payload}.${signature(usage.usedAt, usage.sessionId, secret)}`;
}

export function readRouletteUsage(
  value: string | undefined,
  now = Date.now(),
  secret = env.SESSION_SECRET,
): RouletteUsage | null {
  if (!value || value.length > 256) return null;
  const [rawUsedAt, sessionId, suppliedSignature, extra] = value.split(".");
  const usedAt = Number(rawUsedAt);
  if (
    extra !== undefined ||
    !Number.isSafeInteger(usedAt) ||
    !sessionIdPattern.test(sessionId || "") ||
    !/^[a-f0-9]{64}$/.test(suppliedSignature || "")
  )
    return null;
  const expected = Buffer.from(signature(usedAt, sessionId, secret), "hex");
  const supplied = Buffer.from(suppliedSignature, "hex");
  if (!timingSafeEqual(expected, supplied)) return null;
  const age = now - usedAt;
  if (age < 0 || age >= rouletteFreePeriodMs) return null;
  return { usedAt, sessionId };
}

export function rouletteUsageCookieOptions(usedAt: number) {
  return {
    path: "/api/v1/roulette",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: env.NODE_ENV === "production",
    expires: new Date(usedAt + rouletteFreePeriodMs),
    maxAge: Math.floor(rouletteFreePeriodMs / 1000),
  };
}
