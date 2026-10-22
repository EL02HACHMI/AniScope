import { analyticsConsent } from "./analytics";

/** Uses the existing opt-in analytics setup; no additional tracker or request. */
export function trackPulseAction(
  action: "catalogue" | "guide" | "memory",
  slug: string,
) {
  if (typeof window === "undefined" || analyticsConsent() !== "accepted")
    return;
  window.gtag?.("event", `pulse_${action}_click`, { article_slug: slug });
}
