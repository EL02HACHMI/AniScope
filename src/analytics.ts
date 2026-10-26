type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

import type { WatchPlatformId } from "./shared/watch-availability";

type Consent = "accepted" | "denied" | null;
type OutboundProvider = "amazon" | WatchPlatformId;

const CONSENT_KEY = "cookie-consent";
let measurementId: string | null = null;
let loaded = false;
let latestPath: string | null = null;

export function analyticsConsent(): Consent {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === "accepted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

function ensureGtag() {
  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = (...args: unknown[]) => {
      window.dataLayer!.push(args);
    };
  }
}

function loadMeasurement() {
  if (!measurementId || loaded || typeof document === "undefined") return;
  loaded = true;
  ensureGtag();
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
  window.gtag?.("js", new Date());
  window.gtag?.("config", measurementId, {
    send_page_view: false,
    anonymize_ip: true,
  });
}

/**
 * Public measurement ID only. The analytics script is never loaded until the
 * visitor accepts measurement cookies in the consent notice.
 */
export function configureAnalytics(id: string | null | undefined) {
  measurementId = id?.startsWith("G-") ? id : null;
  if (analyticsConsent() === "accepted") loadMeasurement();
}

export function grantAnalyticsConsent() {
  try {
    localStorage.setItem(CONSENT_KEY, "accepted");
  } catch {
    /* Consent still applies for this page load. */
  }
  loadMeasurement();
  trackPageView(
    latestPath || `${window.location.pathname}${window.location.search}`,
  );
}

export function denyAnalyticsConsent() {
  try {
    localStorage.setItem(CONSENT_KEY, "denied");
  } catch {
    /* Consent still applies for this page load. */
  }
}

export function trackPageView(path: string) {
  latestPath = path;
  if (!measurementId || !loaded || typeof document === "undefined") return;
  window.gtag?.("event", "page_view", {
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
  });
}

/** First-party outbound log plus a GA4 event when measurement is enabled. */
export function trackOutboundEvent(
  provider: OutboundProvider,
  {
    animeId,
    language = "en",
    placement,
  }: { animeId: string; language?: string; placement: string },
) {
  try {
    void fetch("/api/v1/events/outbound", {
      method: "POST",
      credentials: "same-origin",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, animeId, language, placement }),
    }).catch(() => undefined);
  } catch {
    /* Outbound navigation must never depend on tracking. */
  }
  if (!measurementId || !loaded) return;
  window.gtag?.("event", "outbound_click", {
    event_category: "outbound",
    event_label: provider,
    placement,
    anime_id: animeId,
  });
}
