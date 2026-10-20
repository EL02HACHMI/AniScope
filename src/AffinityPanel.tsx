import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "./api";
import { Notice } from "./components";
import { tr, locale, intlLocale } from "./i18n";
import type { AffinityResult } from "./shared/affinity";
import { PremiumGate } from "./PremiumGate";
import { usePremiumAccess } from "./premium-access";
export function AffinityPanel({
  id,
  enabled,
  local = false,
}: {
  id: string;
  enabled: boolean;
  local?: boolean;
}) {
  const premiumUnlocked = usePremiumAccess();
  const [preferences, setPreferences] = useState("");
  const [result, setResult] = useState<AffinityResult | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const generation = useRef(0);
  async function submit() {
    const current = ++generation.current;
    setPending(true);
    setError("");
    setResult(null);
    try {
      const value = await api<AffinityResult>(`/anime/${id}/affinity`, {
        method: "POST",
        body: JSON.stringify({
          preferences: preferences.trim(),
          language: locale,
        }),
      });
      if (current === generation.current) setResult(value);
    } catch (e) {
      if (current === generation.current)
        setError(e instanceof Error ? e.message : tr("Service indisponible."));
    } finally {
      if (current === generation.current) setPending(false);
    }
  }
  if (!premiumUnlocked) return <PremiumGate label={tr("Estimer mon affinité (Premium)")} feature="affinity"><p>Your personal tastes are used only when you request a match.</p></PremiumGate>;
  return (
    <section
      className="panel affinity-panel"
      aria-labelledby="affinity-title"
    >
      <div className="eyebrow">{tr("POUR VOUS")}</div>
      <h2 id="affinity-title">{tr("Est-ce que cet anime peut me plaire ?")}</h2>
      <p className="muted">
        {tr("Vos goûts et les avis disponibles, rapprochés par l’IA.")}
      </p>
      <div className={!premiumUnlocked ? "premium-gate-closed" : undefined}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (premiumUnlocked && enabled && !pending && preferences.trim().length >= 10)
            void submit();
        }}
      >
        <label htmlFor="affinity-preferences">{tr("Vos goûts")}</label>
        <textarea
          id="affinity-preferences"
          required
          minLength={10}
          maxLength={800}
          value={preferences}
          placeholder={tr(
            "Ex. : j’aime les aventures et les personnages travaillés, mais pas les combats répétitifs.",
          )}
          onChange={(e) => {
            generation.current++;
            setPreferences(e.target.value);
            setResult(null);
            setError("");
            setPending(false);
          }}
        />
        <small className="muted">
          {local
            ? tr("10 à 800 caractères · analyse sur ce serveur.")
            : tr("10 à 800 caractères · transmis au service IA configuré.")}
        </small>
        <button
          className="button primary"
          type="submit"
          disabled={!premiumUnlocked || !enabled || pending || preferences.trim().length < 10}
        >
          {pending ? tr("Analyse en cours…") : tr("Estimer mon affinité")}
        </button>
      </form>
      {!enabled && (
        <p className="empty-state muted" role="status">
          {tr("Analyse personnalisée bientôt disponible.")}
        </p>
      )}
      {error && <Notice error>{error}</Notice>}
      <div aria-live="polite" aria-busy={pending}>
        {result && (
          <div className="affinity-result">
            <div className="affinity-score">
              <strong>{result.percentage.toLocaleString(intlLocale())}%</strong>
              <span>{tr("d’affinité estimée")}</span>
            </div>
            {local ? (
              <details className="original-copy">
                <summary>{tr("Comment cet indice est-il calculé ?")}</summary>
                <p>{result.explanation}</p>
              </details>
            ) : (
              <p>{result.explanation}</p>
            )}
            {(
              [
                [tr("Ce qui pourrait vous plaire"), result.reasons],
                [tr("Ce qui pourrait vous déplaire"), result.cautions],
              ] as const
            ).map(
              ([title, items]) =>
                items.length > 0 && (
                  <div key={title}>
                    <h3>{title}</h3>
                    <ul>
                      {items.map((reason, i) => (
                        <li key={i}>
                          {reason.text}
                          <div className="affinity-evidence">
                            {reason.reviewIds.map((reviewId) => {
                              const evidence = result.evidence.find(
                                (r) => r.id === reviewId,
                              );
                              return (
                                evidence && (
                                  <span key={reviewId}>
                                    {evidence.url ? (
                                      <a
                                        href={evidence.url}
                                        target="_blank"
                                        rel="noreferrer"
                                      >
                                        {tr("Avis source")} · {evidence.source}{" "}
                                        · {evidence.author || reviewId}
                                      </a>
                                    ) : (
                                      <a href={"#review-" + reviewId}>
                                        {tr("Avis source")} ·{" "}
                                        {evidence.author || reviewId}
                                      </a>
                                    )}
                                  </span>
                                )
                              );
                            })}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ),
            )}
            <small className="muted">
              {new Date(result.analyzedAt).toLocaleString(intlLocale())}
            </small>
          </div>
        )}
      </div>
      <p className="muted affinity-disclaimer">
        {tr(
          "Indice subjectif, sans garantie de visionnage ou de satisfaction.",
        )}
      </p>
      </div>
      {!premiumUnlocked && (
        <PremiumGate label={tr("Estimer mon affinité (Premium)")}>
          <p className="small muted">
            {tr("Premium unlocks personalized AI verdicts.")}{" "}
            <Link to="/premium">{tr("See Premium plans")}</Link>
          </p>
        </PremiumGate>
      )}
    </section>
  );
}
