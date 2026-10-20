import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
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
import { api, useAPI } from "../api";
import { accountLink, useAccount, type PremiumAccess } from "../auth";
import { PremiumGate } from "../PremiumGate";

const premiumFeatures = [
  "Personalized AI verdict for every anime",
  "Affinity score based on your own taste profile",
  "Deeper editorial analysis of story, pacing and direction",
];

export default function PremiumPage() {
  const queryClient = useQueryClient();
  const account = useAccount();
  const access = useAPI<PremiumAccess>("/billing/access");
  const location = useLocation();
  const navigate = useNavigate();
  const [action, setAction] = useState<
    "" | "verify" | "checkout" | "manage" | "restore"
  >("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const stripeParams = new URLSearchParams(location.search);
  const stripeStatus = stripeParams.get("stripe");
  const sessionId = stripeParams.get("session_id");
  const userId = account.user?.id;
  const unlocked = !!userId && access.data?.active === true;
  const checkoutAvailable =
    account.config.data?.billing?.subscriptionEnabled === true;
  const signInLink = accountLink(location.pathname + location.search);

  useEffect(() => {
    document.title = "AniWorth Premium";
  }, []);

  useEffect(() => {
    if (stripeStatus !== "success") return;
    if (!sessionId) {
      setError("Payment could not be verified. No Premium access was granted.");
      return;
    }
    // Never claim an anonymous checkout or reuse its result across accounts.
    if (!userId) return;
    let canceled = false;
    setAction("verify");
    setError("");
    queryClient
      .fetchQuery({
        queryKey: ["verify-checkout", userId, sessionId],
        queryFn: () =>
          api<PremiumAccess>("/billing/verify", {
            method: "POST",
            body: JSON.stringify({ sessionId }),
          }),
        staleTime: 60_000,
        retry: false,
      })
      .then(async (result) => {
        if (canceled) return;
        await queryClient.cancelQueries({ queryKey: ["/billing/access"] });
        if (canceled) return;
        queryClient.setQueryData(["/billing/access"], result);
        if (!result.active)
          setNotice(
            "Your payment is still being confirmed. Refresh your subscription status shortly before trying another payment.",
          );
        setAction("");
        navigate("/premium", { replace: true });
      })
      .catch(() => {
        if (!canceled)
          setError(
            "Payment verification is unavailable. Sign in to the account used at checkout, then try again or contact support.",
          );
      })
      .finally(() => {
        if (!canceled) setAction("");
      });
    return () => {
      canceled = true;
    };
  }, [queryClient, navigate, stripeStatus, sessionId, userId]);

  async function startCheckout() {
    if (!account.user) {
      navigate(signInLink);
      return;
    }
    setAction("checkout");
    setError("");
    try {
      const result = await api<{ url: string }>(
        "/billing/subscription-session",
        {
          method: "POST",
          body: JSON.stringify({ language: "en" }),
        },
      );
      window.location.assign(result.url);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Payment temporarily unavailable.",
      );
      setAction("");
    }
  }

  async function manageBilling() {
    setAction("manage");
    setError("");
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
      setAction("");
    }
  }

  async function restorePurchase() {
    setAction("restore");
    setError("");
    try {
      const result = await api<PremiumAccess>("/billing/restore", {
        method: "POST",
        body: "{}",
      });
      await queryClient.cancelQueries({ queryKey: ["/billing/access"] });
      queryClient.setQueryData(["/billing/access"], result);
      if (!result.active)
        setNotice(
          "No active Premium subscription was found for this previous purchase. You can check its billing status below.",
        );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Your previous purchase could not be restored. Please contact support before paying again.",
      );
    } finally {
      setAction("");
    }
  }

  const busy = !!action || account.pending || access.isFetching;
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
      {action === "verify" && (
        <p role="status">{tr("Verifying your payment…")}</p>
      )}
      {notice && !unlocked && (
        <p className="notice" role="status">
          {notice}{" "}
          <button
            className="account-text-button"
            disabled={busy}
            onClick={() => void access.refetch()}
          >
            {tr("Refresh subscription status")}
          </button>
        </p>
      )}

      {unlocked ? (
        <section className="panel premium-active" aria-live="polite">
          <ShieldCheck size={24} aria-hidden="true" />
          <div>
            <h2>{tr("Premium is active on your account")}</h2>
            <p>
              {tr(
                "Sign in on any device to use your personalized analysis and affinity score.",
              )}
            </p>
          </div>
          <Link className="button secondary" to="/account">
            {tr("Your account")}
          </Link>
        </section>
      ) : (
        <section
          className="panel premium-offer"
          aria-label={tr("Premium plan")}
        >
          <header className="premium-offer-header">
            <Sparkles size={22} aria-hidden="true" />
            <div>
              <h2>{tr("Premium subscription")}</h2>
              <p className="muted">
                {tr("Cancel anytime. Secured by Stripe.")}
              </p>
            </div>
          </header>
          <ul className="premium-features">
            {premiumFeatures.map((feature) => (
              <li key={feature}>
                <Check size={15} aria-hidden="true" />
                {tr(feature)}
              </li>
            ))}
          </ul>
          {account.pending || access.isPending ? (
            <p role="status">{tr("Checking your subscription…")}</p>
          ) : account.error || access.error ? (
            <p role="alert">
              {tr(
                "We could not check your account or subscription. Please refresh before continuing to payment.",
              )}
            </p>
          ) : !account.enabled ? (
            <p className="notice" role="status">
              {tr(
                "Premium subscriptions are temporarily unavailable while account services are being configured.",
              )}
            </p>
          ) : !account.user ? (
            <>
              <p>
                {tr(
                  stripeStatus === "success"
                    ? "Sign in to the account used at checkout to verify your payment."
                    : "Create an account or sign in before subscribing. Your Premium access will follow your account across devices.",
                )}
              </p>
              <Link className="button primary premium-checkout" to={signInLink}>
                {tr("Sign in or create an account")}
              </Link>
            </>
          ) : !checkoutAvailable ? (
            <p className="notice" role="status">
              {tr(
                "New subscriptions are temporarily unavailable. Existing subscribers can manage their billing below.",
              )}
            </p>
          ) : !access.data?.legacyAvailable && !notice ? (
            <button
              type="button"
              className="button primary premium-checkout"
              disabled={busy}
              onClick={() => void startCheckout()}
            >
              {action === "checkout" ? (
                <RefreshCw size={15} aria-hidden="true" className="spin" />
              ) : (
                <Sparkles size={15} aria-hidden="true" />
              )}
              {tr(action === "checkout" ? "Redirecting…" : "Start Premium")}
            </button>
          ) : null}
          <p className="muted small">
            {tr(
              "Your exact price, currency and billing interval are shown securely at checkout before you pay.",
            )}
          </p>
        </section>
      )}

      {account.enabled && access.data?.legacyAvailable && (
        <section className="panel premium-recovery">
          <h2>{tr("Already purchased Premium in this browser?")}</h2>
          <p>
            {tr(
              "Connect your previous purchase to your account. We will verify it with Stripe before restoring access.",
            )}
          </p>
          {account.user ? (
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => void restorePurchase()}
            >
              {tr(
                action === "restore"
                  ? "Restoring…"
                  : "Restore previous purchase",
              )}
            </button>
          ) : (
            <Link className="button secondary" to={signInLink}>
              {tr("Sign in to restore your purchase")}
            </Link>
          )}
        </section>
      )}

      {account.user && (unlocked || access.data?.hasSubscription) && (
        <div className="premium-account-billing">
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() => void manageBilling()}
          >
            <CreditCard size={15} aria-hidden="true" />
            {tr(action === "manage" ? "Opening billing…" : "Manage billing")}
          </button>
          <p className="small muted">
            {tr(
              "View invoices, update your payment method or manage your subscription in Stripe.",
            )}
          </p>
        </div>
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
