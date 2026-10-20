import { env } from "./config.js";
import { recordExternal } from "./timing.js";
export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code = "REQUEST_FAILED",
  ) {
    super(message);
  }
}
export class Cache<T> {
  private entries = new Map<string, { value: T; expires: number }>();
  constructor(
    private ttl: number,
    private max = 300,
  ) {}
  get(key: string) {
    const e = this.entries.get(key);
    if (!e) return undefined;
    if (e.expires <= Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return e.value;
  }
  set(key: string, value: T) {
    if (this.entries.size >= this.max)
      this.entries.delete(this.entries.keys().next().value!);
    this.entries.set(key, { value, expires: Date.now() + this.ttl });
  }
  clear() {
    this.entries.clear();
  }
}
const ttlCaches = new Map<number, Cache<unknown>>();
const pending = new Map<string, Promise<unknown>>();
export async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  return cachedFor(key, env.CACHE_TTL_SECONDS * 1000, fn);
}
export async function cachedFor<T>(
  key: string,
  ttl: number,
  fn: () => Promise<T>,
): Promise<T> {
  let scopedCache = ttlCaches.get(ttl);
  if (!scopedCache) {
    scopedCache = new Cache<unknown>(ttl, 300);
    ttlCaches.set(ttl, scopedCache);
  }
  const scopedKey = `${ttl}:${key}`;
  const hit = scopedCache.get(scopedKey);
  if (hit !== undefined) return hit as T;
  const flight = pending.get(scopedKey);
  if (flight) return flight as Promise<T>;
  const p = fn()
    .then((value) => {
      scopedCache!.set(scopedKey, value);
      return value;
    })
    .finally(() => pending.delete(scopedKey));
  pending.set(scopedKey, p);
  return p;
}
export class Remote {
  private next = 0;
  private blockedUntil = 0;
  private networkRetryAt = 0;
  private queued = 0;
  private tail: Promise<void> = Promise.resolve();
  lastSuccess?: string;
  lastError?: string;
  constructor(private interval: number) {}
  async json(url: string, init: RequestInit = {}) {
    const queuedAt = performance.now();
    let networkStarted: number | undefined;
    const checkNetworkCooldown = () => {
      if (Date.now() < this.networkRetryAt)
        throw new AppError(
          503,
          "Fournisseur temporairement injoignable. Réessayez dans quelques instants.",
          "PROVIDER_NETWORK",
        );
    };
    checkNetworkCooldown();
    if (this.queued >= 10 || Date.now() < this.blockedUntil)
      throw new AppError(
        503,
        "Le fournisseur limite les requêtes. Réessayez plus tard.",
        "PROVIDER_BUSY",
      );
    this.queued++;
    const previous = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      checkNetworkCooldown();
      if (Date.now() < this.blockedUntil)
        throw new AppError(
          503,
          "Quota du fournisseur atteint.",
          "PROVIDER_BUSY",
        );
      const delay = Math.max(0, this.next - Date.now());
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
      this.next = Date.now() + this.interval;
      networkStarted = performance.now();
      const response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(env.PROVIDER_TIMEOUT_MS),
      });
      if (response.status === 429) {
        const retry = Number(response.headers.get("retry-after") || 60);
        this.blockedUntil =
          Date.now() +
          Math.max(60000, Number.isFinite(retry) ? retry * 1000 : 60000);
        throw new AppError(
          503,
          "Quota du fournisseur atteint.",
          "PROVIDER_RATE_LIMIT",
        );
      }
      if (!response.ok)
        throw new AppError(
          response.status === 404 ? 404 : 502,
          `Fournisseur indisponible (HTTP ${response.status}).`,
          "PROVIDER_ERROR",
        );
      const data = await response.json();
      if (data.errors?.length)
        throw new AppError(
          502,
          "Le fournisseur a rejeté la requête.",
          "PROVIDER_ERROR",
        );
      this.lastSuccess = new Date().toISOString();
      this.lastError = undefined;
      return data;
    } catch (e) {
      this.lastError = e instanceof AppError ? e.code : "PROVIDER_NETWORK";
      if (e instanceof AppError) throw e;
      // Fail queued requests promptly rather than stacking connection timeouts.
      this.networkRetryAt = Date.now() + 30000;
      throw new AppError(
        502,
        "Connexion au fournisseur impossible ou délai dépassé.",
        "PROVIDER_NETWORK",
      );
    } finally {
      recordExternal(networkStarted === undefined ? 0 : performance.now() - networkStarted,
        (networkStarted ?? performance.now()) - queuedAt);
      this.queued--;
      release();
    }
  }
}
export const plain = (s: string | null | undefined) =>
  (s || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
