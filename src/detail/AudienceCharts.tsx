import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { tr, intlLocale } from "../i18n";
import { number, source } from "./format";
import { Notice } from "../components";
import type { Score } from "../shared/types";
export interface AudienceStats {
  sampleSize: number;
  classified: number;
  counts: Record<string, number>;
  classificationOrigins?: { source: number; ai: number };
  distribution: { score: number; count: number }[];
  distributionSource?: string;
  warnings?: string[];
}
const colors = ["#8db9a6", "#d4b875", "#df8e83"];
export function AudienceCharts({
  stats,
  score,
  loading,
  error,
}: {
  stats?: AudienceStats;
  score?: Score;
  loading: boolean;
  error?: string;
}) {
  const distribution = stats?.distribution || [];
  const votes = distribution.reduce((sum, row) => sum + row.count, 0);
  const provider = source(
    stats?.distributionSource || score?.provider || "tenrai",
  );
  const rows = [
    { key: "positive", name: tr("Recommandés") },
    { key: "mixed", name: tr("Avis partagés") },
    { key: "negative", name: tr("Non recommandés") },
  ].map((row) => ({ ...row, value: stats?.counts[row.key] || 0 }));
  const classified =
    (stats?.classificationOrigins?.source || 0) > 0 &&
    !stats?.classificationOrigins?.ai
      ? rows.reduce((sum, row) => sum + row.value, 0)
      : 0;
  return (
    <section
      id="charts"
      className="detail-section audience-section"
      aria-labelledby="audience-title"
    >
      <div className="section-heading">
        <div>
          <div className="eyebrow">{tr("LES DONNÉES DU PUBLIC")}</div>
          <h2 id="audience-title">{tr("Les chiffres, avec leurs nuances.")}</h2>
        </div>
        <span className="section-index" aria-hidden="true">
          03
        </span>
      </div>
      <p className="section-deck">
        {tr(
          "Une note mesure une évaluation. Une recommandation écrite exprime un point de vue : les deux ne sont pas interchangeables.",
        )}
      </p>
      {loading ? (
        <div
          className="chart-loading skeleton"
          role="status"
          aria-label={tr("Chargement")}
        />
      ) : (
        <div className="graph-grid">
          <section className="audience-rating panel">
            <div className="chart-label">{tr("RÉPARTITION DES NOTES")}</div>
            <h3>{tr("Les nuances derrière la moyenne")}</h3>
            <div className="rating-summary">
              {score && (
                <span>
                  <strong>{number(score.value)}</strong>/
                  {number(score.scale, 0)}
                </span>
              )}
              <p>
                {score?.votes != null
                  ? tr("{0} notes", [number(score.votes, 0)])
                  : tr("Nombre de votes non fourni")}
                <small>{provider}</small>
              </p>
            </div>
            {votes >= 20 ? (
              <>
                <div
                  className="chart"
                  role="img"
                  aria-label={tr(
                    "Histogramme des notes {0}, source distincte des avis écrits",
                    [provider],
                  )}
                >
                  <ResponsiveContainer width="100%" height={205}>
                    <BarChart
                      data={distribution}
                      margin={{ top: 12, right: 8, left: 0, bottom: 0 }}
                    >
                      <XAxis
                        type="number"
                        domain={[1, 10]}
                        ticks={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]}
                        dataKey="score"
                        tickFormatter={(value) => number(value, 0)}
                        stroke="#85838d"
                        tickLine={false}
                        axisLine={false}
                        fontSize={10}
                      />
                      <YAxis
                        width={44}
                        stroke="#85838d"
                        axisLine={false}
                        tickLine={false}
                        fontSize={10}
                        tickFormatter={(value) =>
                          Intl.NumberFormat(intlLocale(), {
                            notation: "compact",
                          }).format(value)
                        }
                      />
                      <Tooltip
                        cursor={{ fill: "#ffffff05" }}
                        contentStyle={{
                          background: "#1a1b20",
                          border: "1px solid #303036",
                          borderRadius: 6,
                        }}
                        labelFormatter={(value) =>
                          tr("Note") + " " + number(Number(value))
                        }
                        formatter={(value) => number(Number(value), 0)}
                      />
                      <Bar
                        dataKey="count"
                        name={tr("Nombre de notes")}
                        fill="#ff7048"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={28}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <details className="chart-data">
                  <summary>
                    {tr("Données du graphique ({0})", [provider])}
                  </summary>
                  <table>
                    <caption className="sr-only">
                      {tr("Répartition des notes")}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">{tr("Note")}</th>
                        <th scope="col">{tr("Nombre de notes")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {distribution.map((row) => (
                        <tr key={row.score}>
                          <td>
                            {number(row.score)}/{number(10, 0)}
                          </td>
                          <td>{number(row.count, 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
                <p className="chart-provenance">
                  {tr(
                    "{0} notes fournies par {1}, distinctes des avis écrits.",
                    [number(votes, 0), provider],
                  )}
                </p>
              </>
            ) : (
              <p className="muted">
                {tr(
                  "Pas assez de données source pour afficher une distribution fiable.",
                )}
              </p>
            )}
          </section>
          <section className="audience-recommendations panel">
            <div className="chart-label">{tr("LES AVIS ÉCRITS")}</div>
            <h3>{tr("Recommander, nuancer, déconseiller.")}</h3>
            {classified > 0 ? (
              <>
                <div className="audience-category-top">
                  <div
                    className="chart sentiment-chart"
                    role="img"
                    aria-label={tr(
                      "Répartition des catégories de recommandation publiées à la source",
                    )}
                  >
                    <ResponsiveContainer width="100%" height={150}>
                      <PieChart>
                        <Pie
                          data={rows}
                          dataKey="value"
                          innerRadius={50}
                          outerRadius={65}
                          strokeWidth={0}
                          isAnimationActive={false}
                        >
                          {rows.map((row, index) => (
                            <Cell key={row.key} fill={colors[index]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: "#1a1b20",
                            border: "1px solid #303036",
                          }}
                          formatter={(value) => number(Number(value), 0)}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <span className="donut-total">
                      <strong>{number(classified, 0)}</strong>
                      <small>{tr("avis classés")}</small>
                    </span>
                  </div>
                  <p>
                    {tr("Première page disponible")}
                    <strong>
                      {tr("{0} avis dans l’échantillon", [
                        number(stats?.sampleSize || 0, 0),
                      ])}
                    </strong>
                  </p>
                </div>
                <div className="sentiment-legend">
                  {rows.map((row, index) => (
                    <span key={row.key}>
                      <i
                        aria-hidden="true"
                        style={{ background: colors[index] }}
                      />
                      <b>{row.name}</b>
                      <span>
                        {" "}
                        : {number(row.value, 0)} (
                        {number(Math.round((row.value / classified) * 100), 0)}{" "}
                        %)
                      </span>
                    </span>
                  ))}
                </div>
                <p className="chart-provenance">
                  {tr(
                    "Catégories publiées par les auteurs à la source, sans analyse IA ni déduction à partir de la note.",
                  )}
                </p>
                <small className="chart-provenance">
                  {tr("Couverture : {0} avis classés sur {1}", [
                    number(classified, 0),
                    number(stats?.sampleSize || 0, 0),
                  ])}
                </small>
              </>
            ) : (
              <p className="muted">
                {tr(
                  "Aucune catégorie de recommandation fournie par la source. Une note seule ne suffit pas pour classer un avis.",
                )}
              </p>
            )}
            <p className="chart-provenance chart-limitation">
              {tr(
                "Les statistiques d’avis portent sur la première page, pas sur tous les spectateurs.",
              )}
            </p>
          </section>
        </div>
      )}
      {error && <Notice error>{error}</Notice>}
      {stats?.warnings?.map((warning) => (
        <Notice key={warning}>{warning}</Notice>
      ))}
    </section>
  );
}
