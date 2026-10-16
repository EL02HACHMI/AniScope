import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { Review } from "./shared/types";
import { intlLocale, tr } from "./i18n";
export function ReviewActivityChart({
  reviews,
  loading,
  error,
}: {
  reviews: Review[];
  loading: boolean;
  error?: string;
}) {
  const counts = new Map<string, number>();
  for (const review of reviews) {
    if (!review.publishedAt) continue;
    const date = new Date(review.publishedAt);
    if (!Number.isFinite(date.getTime())) continue;
    const month = date.toISOString().slice(0, 7);
    counts.set(month, (counts.get(month) || 0) + 1);
  }
  const rows = [...counts]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));
  const dated = rows.reduce((total, row) => total + row.count, 0);
  const label = (month: string) =>
    new Date(month + "-01T00:00:00Z").toLocaleDateString(intlLocale(), {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  return (
    <section
      className="panel review-activity"
      aria-labelledby="review-activity-title"
    >
      <div className="eyebrow">{tr("PUBLICATION DES AVIS")}</div>
      <h2 id="review-activity-title">
        {tr("Quand les gens donnent leur avis")}
      </h2>
      {loading ? (
        <p role="status">{tr("Chargement des avis…")}</p>
      ) : error ? (
        <p role="alert">{tr(error)}</p>
      ) : rows.length ? (
        <>
          <div
            className="chart"
            role="img"
            aria-label={tr(
              "Nombre d’avis publiés par mois dans la page consultée",
            )}
          >
            <ResponsiveContainer width="100%" height={230}>
              <BarChart
                data={rows}
                margin={{ top: 10, right: 16, bottom: 8, left: 0 }}
              >
                <XAxis
                  dataKey="month"
                  tickFormatter={label}
                  stroke="#969ba7"
                  minTickGap={25}
                />
                <YAxis allowDecimals={false} stroke="#969ba7" />
                <Tooltip
                  cursor={{ fill: "#8ca9ff", fillOpacity: 0.1 }}
                  labelFormatter={(month) => label(String(month))}
                  contentStyle={{
                    background: "#191c24",
                    border: "1px solid #343945",
                  }}
                />
                <Bar
                  isAnimationActive={false}
                  dataKey="count"
                  name={tr("Nombre d’avis")}
                  fill="#8ca9ff"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details>
            <summary>{tr("Données du graphique des publications")}</summary>
            <ul>
              {rows.map((row) => (
                <li key={row.month}>
                  {label(row.month)} : {row.count.toLocaleString(intlLocale())}
                </li>
              ))}
            </ul>
          </details>
        </>
      ) : (
        <p className="muted">
          {tr("Aucun avis daté disponible pour tracer ce graphique.")}
        </p>
      )}
      <p className="muted">
        {tr("{0} avis datés sur {1} avis accessibles dans la page consultée.", [
          dated,
          reviews.length,
        ])}
      </p>
      <small>
        {tr(
          "Ce graphique montre uniquement les avis chargés, pas l’évolution de la popularité de l’anime. Les avis sans date sont exclus ; les mois absents ne signifient pas qu’aucun avis n’a été publié.",
        )}
      </small>
    </section>
  );
}
