import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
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
  distribution?: { score: number; count: number }[];
  distributionSource?: string;
  warnings?: string[];
}
const colors = ["#8db9a6", "#d4b875", "#df8e83"];
const scoreColors = ["#ff7048", "#e9bd78", "#7fd0bc", "#8db9a6", "#c5a3d8"];
type ScoreRow = {
  key: string;
  label: string;
  normalized: number;
  raw: string;
  votes: number | null;
};
export function AudienceCharts({
  stats,
  scores = [],
  loading,
  error,
}: {
  stats?: AudienceStats;
  scores?: Score[];
  loading: boolean;
  error?: string;
}) {
  const rows: ScoreRow[] = scores
    .filter(
      (score) =>
        Number.isFinite(score.value) &&
        Number.isFinite(score.scale) &&
        score.scale > 0,
    )
    .map((score, index) => ({
      key: `${score.provider}-${index}`,
      label: source(score.provider),
      normalized: (score.value / score.scale) * 10,
      raw: `${number(score.value)}/${number(score.scale)}`,
      votes: score.votes,
    }))
    .sort((left, right) => right.normalized - left.normalized);
  const chartHeight = Math.max(190, rows.length * 54 + 42);
  const categories = [
    { key: "positive", name: tr("Recommandés") },
    { key: "mixed", name: tr("Avis partagés") },
    { key: "negative", name: tr("Non recommandés") },
  ].map((row) => ({ ...row, value: stats?.counts[row.key] || 0 }));
  const classified =
    (stats?.classificationOrigins?.source || 0) > 0 &&
    !stats?.classificationOrigins?.ai
      ? categories.reduce((sum, row) => sum + row.value, 0)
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
      </div>
      {loading ? (
        <div
          className="chart-loading skeleton"
          role="status"
          aria-label={tr("Chargement")}
        />
      ) : (
        <div className="graph-grid">
          <section className="audience-rating panel">
            <h3 className="chart-label">
              {tr("Compare audience scores by source")}
            </h3>
            <h4 className="chart-caption">
              {tr("Each score keeps its original scale and vote count.")}
            </h4>
            {rows.length ? (
              <>
                <div
                  className="chart source-comparison-chart"
                  role="img"
                  aria-label={tr(
                    "Audience score comparison across {0} independent sources",
                    [String(rows.length)],
                  )}
                >
                  <ResponsiveContainer width="100%" height={chartHeight}>
                    <BarChart
                      data={rows}
                      layout="vertical"
                      margin={{ top: 6, right: 26, left: 4, bottom: 6 }}
                    >
                      <XAxis
                        type="number"
                        domain={[0, 10]}
                        ticks={[0, 2, 4, 6, 8, 10]}
                        tickFormatter={(value) => number(Number(value), 0)}
                        stroke="#85838d"
                        tickLine={false}
                        axisLine={false}
                        fontSize={10}
                      />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={142}
                        stroke="#85838d"
                        axisLine={false}
                        tickLine={false}
                        fontSize={10}
                        tick={{ fill: "#d8d2ca" }}
                      />
                      <Tooltip
                        cursor={{ fill: "#ffffff05" }}
                        contentStyle={{
                          background: "#1a1b20",
                          border: "1px solid #303036",
                          borderRadius: 6,
                        }}
                        formatter={(value) => [
                          `${number(Number(value))}/10`,
                          tr("Normalized score"),
                        ]}
                      />
                      <Bar
                        dataKey="normalized"
                        name={tr("Normalized score")}
                        radius={[0, 4, 4, 0]}
                        maxBarSize={22}
                        isAnimationActive={false}
                      >
                        {rows.map((row, index) => (
                          <Cell
                            key={row.key}
                            fill={scoreColors[index % scoreColors.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="source-score-legend">
                  {rows.map((row) => (
                    <span key={row.key}>
                      <strong>{row.label}</strong>
                      {row.raw}
                      {row.votes !== null && (
                        <>
                          {" · "}
                          {tr("{0} votes", [
                            row.votes.toLocaleString(intlLocale()),
                          ])}
                        </>
                      )}
                    </span>
                  ))}
                </div>
                <details className="chart-data">
                  <summary>{tr("Chart data")}</summary>
                  <table>
                    <caption className="sr-only">
                      {tr("Audience scores by source")}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">{tr("Source")}</th>
                        <th scope="col">{tr("Original score")}</th>
                        <th scope="col">{tr("Score out of 10")}</th>
                        <th scope="col">{tr("Votes")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.key}>
                          <th scope="row">{row.label}</th>
                          <td>{row.raw}</td>
                          <td>{number(row.normalized)}/10</td>
                          <td>
                            {row.votes !== null
                              ? number(row.votes, 0)
                              : tr("Not provided")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
                <p className="chart-provenance">
                  {tr(
                    "Scores are normalized to 10 only for comparison; the original score is shown for each source.",
                  )}
                </p>
              </>
            ) : (
              <p className="muted">
                {tr(
                  "No sourced audience scores are available for this anime.",
                )}
              </p>
            )}
          </section>
          <section className="audience-recommendations panel">
            <h3 className="chart-label">{tr("LES AVIS ÉCRITS")}</h3>
            <h4 className="chart-caption">
              {tr("Recommander, nuancer, déconseiller.")}
            </h4>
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
                          data={categories}
                          dataKey="value"
                          innerRadius={50}
                          outerRadius={65}
                          strokeWidth={0}
                          isAnimationActive={false}
                        >
                          {categories.map((row, index) => (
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
                </div>
                <div className="sentiment-legend">
                  {categories.map((row, index) => (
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
                <small className="chart-provenance">
                  {tr("{0} of {1} reviews classified · first page only", [
                    number(classified, 0),
                    number(stats?.sampleSize || 0, 0),
                  ])}
                </small>
              </>
            ) : (
              <p className="muted">
                {tr("No recommendation categories from this source.")}
              </p>
            )}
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
