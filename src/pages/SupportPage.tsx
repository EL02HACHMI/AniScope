import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, Sparkles, Database, Brain } from "lucide-react";
import { tr, useLocale } from "../i18n";

type DonationAmount = "2" | "5" | "10";

export default function SupportPage() {
  const language = useLocale();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function checkout(
    path: "/billing/donation-session" | "/billing/subscription-session",
    body: Record<string, string>,
    key: string,
  ) {
    setLoading(key);
    setError("");
    try {
      const response = await fetch(`/api/v1${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, language }),
      });
      const result = (await response.json()) as {
        url?: string;
        error?: { message?: string };
      };
      if (!response.ok || !result.url)
        throw new Error(result.error?.message || "CHECKOUT_UNAVAILABLE");
      window.location.assign(result.url);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : tr("Paiement momentanément indisponible."),
      );
      setLoading(null);
    }
  }

  const donations: {
    amount: DonationAmount;
    title: string;
    icon: typeof Heart;
  }[] = [
    { amount: "2", title: tr("Fuel the next verdict"), icon: Brain },
    { amount: "5", title: tr("Support a new anime source"), icon: Database },
    { amount: "10", title: tr("Fund deeper analysis"), icon: Sparkles },
  ];

  return (
    <main className="container page support-page">
      <div className="eyebrow">ANIWORTH / SUPPORT</div>
      <h1>{tr("Help AniWorth judge anime better")}</h1>
      <p className="lead">
        {tr(
          "Your contribution helps us pay for AI analysis, reliable anime data and new decision tools.",
        )}
      </p>
      {new URLSearchParams(window.location.search).get("stripe") ===
        "success" && (
        <p className="notice success" role="status">
          {tr("Merci : ton soutien a bien été transmis à Stripe.")}
        </p>
      )}
      <section className="support-grid" aria-label={tr("Support AniWorth")}>
        {donations.map(({ amount, title, icon: Icon }) => (
          <article className="panel support-card" key={amount}>
            <Icon size={22} aria-hidden="true" />
            <h2>{amount} €</h2>
            <p>{title}</p>
            <button
              className="button secondary"
              disabled={loading !== null}
              onClick={() =>
                void checkout(
                  "/billing/donation-session",
                  { amount },
                  `donation-${amount}`,
                )
              }
            >
              {loading === `donation-${amount}`
                ? tr("Redirection…")
                : tr("Contribute")}
            </button>
          </article>
        ))}
      </section>
      <section className="panel support-premium">
        <Sparkles size={24} aria-hidden="true" />
        <div>
          <h2>{tr("AniWorth Premium — 4,99 € / month")}</h2>
          <p>
            {tr(
              "Unlock deeper AI-assisted analysis when Premium access is activated.",
            )}{" "}
            <Link to="/premium">{tr("See Premium plans")}</Link>
          </p>
        </div>
        <button
          className="button primary"
          disabled={loading !== null}
          onClick={() =>
            void checkout(
              "/billing/subscription-session",
              {},
              "premium",
            )
          }
        >
          {loading === "premium"
            ? tr("Redirection…")
            : tr("Start Premium")}
        </button>
      </section>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <p className="muted small">
        <Heart size={13} aria-hidden="true" />{" "}
        {tr("Payments are securely processed by Stripe.")}
      </p>
    </main>
  );
}
