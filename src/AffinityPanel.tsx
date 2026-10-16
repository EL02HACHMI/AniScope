import { useRef, useState } from "react";
import { api } from "./api";
import { Notice } from "./components";
import { tr, locale, intlLocale } from "./i18n";
import type { AffinityResult } from "./shared/affinity";
export function AffinityPanel({
  id,
  enabled,
  local = false,
}: {
  id: string;
  enabled: boolean;
  local?: boolean;
}) {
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
  return (
    <section className="panel affinity-panel" aria-labelledby="affinity-title">
      <div className="eyebrow">{tr("POUR VOUS")}</div>
      <h2 id="affinity-title">{tr("Est-ce que cet anime peut me plaire ?")}</h2>
      <p className="muted">
        {tr(
          "Un indice d’affinité selon vos goûts et les avis disponibles, avec les explications de l’IA.",
        )}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (enabled && !pending && preferences.trim().length >= 10)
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
            ? tr(
                "Décrivez vos goûts (10 à 800 caractères). Le modèle IA local compare les textes sur ce serveur, sans envoyer vos goûts à un fournisseur externe ni les enregistrer dans votre compte.",
              )
            : tr(
                "Décrivez ce que vous aimez et ce que vous évitez (10 à 800 caractères). Ces goûts sont envoyés au fournisseur IA configuré pour cette analyse, sans être enregistrés dans votre compte.",
              )}
        </small>
        <button
          className="button primary"
          type="submit"
          disabled={!enabled || pending || preferences.trim().length < 10}
        >
          {pending ? tr("Analyse en cours…") : tr("Estimer mon affinité")}
        </button>
      </form>
      {!enabled && (
        <Notice>
          {tr(
            "L’IA doit être configurée pour calculer votre affinité. Aucun pourcentage n’est inventé.",
          )}
        </Notice>
      )}
      {error && <Notice error>{error}</Notice>}
      <div aria-live="polite" aria-busy={pending}>
        {result && (
          <div className="affinity-result">
            <div className="affinity-score">
              <strong>{result.percentage.toLocaleString(intlLocale())}%</strong>
              <span>{tr("d’affinité estimée")}</span>
            </div>
            <p>{result.explanation}</p>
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
            <p className="muted">
              {tr(
                "Basé sur {0} avis exploitables, issus de la première page disponible.",
                [result.sampleSize],
              )}
            </p>
            <small className="muted">
              {result.model} ·{" "}
              {new Date(result.analyzedAt).toLocaleString(intlLocale())}
            </small>
          </div>
        )}
      </div>
      <p className="muted affinity-disclaimer">
        {tr(
          "Ce pourcentage est un indice subjectif, pas une probabilité mesurée que vous regarderez ou aimerez l’anime. Les avis disponibles peuvent être peu représentatifs.",
        )}
      </p>
    </section>
  );
}
