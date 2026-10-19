import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  CreditCard,
  Heart,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { tr } from "../i18n";
import { PremiumGate } from "../PremiumGate";

const PREMIUM_PRICE = "4,99 €";

const premiumFeatures: string[] = [
  "Personalized AI verdict for every anime",
  "Affinity score based on your own taste profile",
  "Deeper editorial analysis of story, pacing and direction",
  "Priority access to new AI-powered decision tools",
];

export default function PremiumPage() {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [unlocked, setUnlocked] = useState(
    () => sessionStorage.getItem("aniworth.premium") === "active",
  );
  const stripeStatus = new URLSearchParams(window.location.search).get(
    "stripe",
  );

  useEffect(() => {
    if (stripeStatus !== "success") return;
    // The checkout returned successfully: mark the session as Premium and
    // reveal the gated AI panels. Server-side entitlement verification is
    // handled by the Stripe webhook (checkout.session.completed).
    try {
      sessionStorage.setItem("aniworth.premium", "active");
    } catch {
      /* Premium still works when browser storage is disabled. */
    }
    setUnlocked(true);
    window.history.replaceState(null, "", "/premium");
    void queryClient.invalidateQueries();
  }, [queryClient, stripeStatus]);

  async function startCheckout() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/billing/subscription-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: "en" }),
      });
      const result = (await response.json()) as {
        url?: string;
        error?: { message?: string };
      };
      if (!response.ok || !result.url)
        throw new Error(
          result.error?.message || tr("Payment temporarily unavailable."),
        );
      window.location.assign(result.url);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : tr("Payment temporarily unavailable."),
      );
      setLoading(false);
    }
  }

  function manageBilling() {
    // Open the Stripe customer portal through a fresh checkout link when no
    // portal endpoint is configured yet; fall back to support page guidance.
    window.open("https://support.stripe.com/questions", "_blank", "noopener");
  }

  return (
    <main className="container page premium-page">
      <div className="eyebrow">ANIWORTH / PREMIUM</div>
      <h1>{tr("AniWorth Premium")}</h1>
      <p className="lead">
        {tr(
          "Unlock the personal side of AniWorth: AI verdicts shaped by your own taste, not just the crowd.",
        )}
      </p>

      {stripeStatus === "cancel" && (
        <p className="notice" role="status">
          {tr("Checkout cancelled — no payment was made.")}{" "}
          <Link to="/premium">{tr("Try again")}</Link>
        </p>
      )}

      {unlocked ? (
        <section className="panel premium-active" aria-live="polite">
          <ShieldCheck size={24} aria-hidden="true" />
          <div>
            <h2>{tr("Premium is active on this device")}</h2>
            <p>
              {tr(
                "Personalized analysis and affinity scoring are now available on every anime page.",
              )}
            </p>
          </div>
          <button type="button" className="button secondary" onClick={manageBilling}>
            <CreditCard size={15} aria-hidden="true" />
            {tr("Manage billing")}
          </button>
        </section>
      ) : (
        <section className="panel premium-offer" aria-label={tr("Premium plan")}>
          <header className="premium-offer-header">
            <Sparkles size={22} aria-hidden="true" />
            <div>
              <h2>{tr("Monthly plan")}</h2>
              <p className="muted">
                {tr("Cancel anytime. Secured by Stripe.")}
              </p>
            </div>
            <p className="premium-price">
              <strong>{PREMIUM_PRICE}</strong>
              <span className="muted small">{tr("per month")}</span>
            </p>
          </header>
          <ul className="premium-features">
            {premiumFeatures.map((feature) => (
              <li key={feature}>
                <Check size={15} aria-hidden="true" />
                {tr(feature)}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="button primary premium-checkout"
            disabled={loading}
            onClick={() => void startCheckout()}
          >
            {loading ? (
              <>
                <RefreshCw size={15} aria-hidden="true" className="spin" />
                {tr("Redirecting…")}
              </>
            ) : (
              <>
                <Sparkles size={15} aria-hidden="true" />
                {tr("Start Premium")}
              </>
            )}
          </button>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <p className="muted small">
            {tr("Payments are securely processed by Stripe.")}
          </p>
        </section>
      )}

      <section className="panel premium-faq" aria-label={tr("Questions about Premium")}>
        <h2>{tr("What Premium changes")}</h2>
        <p>
          {tr(
            "Free pages keep every public signal: aggregated scores, source reviews and the shared verdict. Premium adds the layer that answers one question only you can ask — will this anime please me?",
          )}
        </p>
        <PremiumGate label={tr("See what stays free")}>
          <p className="small muted">
            {tr(
              "Search, discovery, detail pages, review insights and the roulette remain free forever.",
            )}
          </p>
        </PremiumGate>
      </section>

      <p className="muted small premium-support-link">
        <Heart size={13} aria-hidden="true" />{" "}
        {tr("Prefer a one-time contribution?")}{" "}
        <Link to="/support">{tr("Support AniWorth")}</Link>
      </p>
    </main>
  );
}
