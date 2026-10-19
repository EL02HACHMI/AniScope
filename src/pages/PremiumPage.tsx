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
import { api } from "../api";
import { usePremiumAccess } from "../premium-access";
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
  const unlocked = usePremiumAccess();
  const stripeStatus = new URLSearchParams(window.location.search).get(
    "stripe",
  );

  useEffect(() => {
    if (stripeStatus !== "success") return;
    const sessionId = new URLSearchParams(window.location.search).get(
      "session_id",
    );
    if (!sessionId) {
      setError("Payment could not be verified. No Premium access was granted.");
      return;
    }
    let canceled = false;
    setLoading(true);
    queryClient
      .fetchQuery({
        queryKey: ["verify-checkout", sessionId],
        queryFn: () =>
          api<{ active: boolean }>("/billing/verify", {
            method: "POST",
            body: JSON.stringify({ sessionId }),
          }),
        staleTime: 60000,
        retry: false,
      })
      .then(async (result) => {
        if (canceled) return;
        await queryClient.cancelQueries({ queryKey: ["/billing/access"] });
        if (canceled) return;
        queryClient.setQueryData(["/billing/access"], result);
        window.history.replaceState(null, "", "/premium");
      })
      .catch(() => {
        if (!canceled)
          setError(
            "Payment verification is unavailable. Try again or contact support.",
          );
      })
      .finally(() => {
        if (!canceled) setLoading(false);
      });
    return () => {
      canceled = true;
    };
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
        cause instanceof Error
          ? cause.message
          : tr("Payment temporarily unavailable."),
      );
      setLoading(false);
    }
  }

  async function manageBilling() {
    try {
      const result = await api<{ url: string }>("/billing/portal", {
        method: "POST",
        body: "{}",
      });
      window.location.assign(result.url);
    } catch {
      setError(
        "Billing management is temporarily unavailable. Please contact support.",
      );
    }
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
          <button
            type="button"
            className="button secondary"
            onClick={() => void manageBilling()}
          >
            <CreditCard size={15} aria-hidden="true" />
            {tr("Manage billing")}
          </button>
        </section>
      ) : (
        <section
          className="panel premium-offer"
          aria-label={tr("Premium plan")}
        >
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

          <p className="muted small">
            {tr("Payments are securely processed by Stripe.")}
          </p>
        </section>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <section
        className="panel premium-faq"
        aria-label={tr("Questions about Premium")}
      >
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
