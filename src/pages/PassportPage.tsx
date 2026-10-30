import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Award, Download, Stamp, Trash2, Upload } from "lucide-react";
import { tr } from "../i18n";
import catMark from "../assets/aniworth-cat-mark.png";
import {
  genreDistribution,
  passportBadges,
  passportCounts,
  parsePassport,
  radarAxes,
  radarPoints,
  radarValues,
  type GenreSlice,
} from "../shared/passport";
import { passportStore, usePassport } from "../passport/passport-store";
import { PersonalImportPanel } from "../personal/PersonalImportPanel";
import "../passport/passport.css";

const RADAR_SIZE = 320;
const RADAR_CENTER = RADAR_SIZE / 2;
const RADAR_RADIUS = 118;

/** Radar slice set: at least three axes are required for a readable radar. */
function radarSlices(record: ReturnType<typeof usePassport>): GenreSlice[] {
  const distribution = genreDistribution(record, 5);
  return distribution.length >= 3 ? distribution : [];
}

/** Draws the shareable PNG passport card on a canvas (no external library). */
function drawPassportCard(
  canvas: HTMLCanvasElement,
  counts: { viewed: number; saved: number; rated: number },
  slices: GenreSlice[],
  badges: { label: string; achieved: boolean }[],
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const width = (canvas.width = 1200);
  const height = (canvas.height = 630);
  context.fillStyle = "#131417";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#ff7048";
  context.fillRect(0, 0, width, 6);
  context.fillStyle = "#ffffff";
  context.font = "700 44px system-ui, sans-serif";
  context.fillText("My anime passport", 64, 96);
  context.fillStyle = "#8d8580";
  context.font = "400 24px system-ui, sans-serif";
  context.fillText("AniWorth · aniworth.com", 64, 134);
  context.fillStyle = "#ffffff";
  context.font = "600 30px system-ui, sans-serif";
  const stats = [
    `${counts.viewed} viewed`,
    `${counts.saved} saved`,
    `${counts.rated} rated`,
  ];
  stats.forEach((line, index) => {
    context.fillText(line, 64, 210 + index * 48);
  });
  context.fillStyle = "#8d8580";
  context.font = "400 20px system-ui, sans-serif";
  context.fillText("Stored only in this browser", 64, 560);
  if (slices.length >= 3) {
    const center = 880;
    const radius = 170;
    const values = radarValues(slices);
    const step = (Math.PI * 2) / slices.length;
    context.strokeStyle = "#ffffff1c";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(center, center, radius, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = "#ff7048";
    context.fillStyle = "#ff70483d";
    context.lineWidth = 3;
    context.beginPath();
    values.forEach((value, index) => {
      const angle = -Math.PI / 2 + step * index;
      const x = center + Math.cos(angle) * radius * value;
      const y = center + Math.sin(angle) * radius * value;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = "#c9c2bd";
    context.font = "400 22px system-ui, sans-serif";
    slices.forEach((slice, index) => {
      const angle = -Math.PI / 2 + step * index;
      const x = center + Math.cos(angle) * (radius + 44);
      const y = center + Math.sin(angle) * (radius + 44);
      context.textAlign = "center";
      context.fillText(`${slice.genre} (${slice.count})`, x, y + 8);
    });
    context.textAlign = "left";
  } else {
    context.fillStyle = "#c9c2bd";
    context.font = "400 26px system-ui, sans-serif";
    context.fillText("Track a few more anime to see your genre radar.", 640, 320);
  }
  const achieved = badges.filter((badge) => badge.achieved);
  context.fillStyle = "#ffab91";
  context.font = "500 22px system-ui, sans-serif";
  context.fillText(
    achieved.length
      ? `Badges: ${achieved.map((badge) => badge.label).join(" · ")}`
      : "No badges yet — keep exploring.",
    64,
    430,
  );
}

export default function PassportPage() {
  const record = usePassport();
  const location = useLocation();
  const [importError, setImportError] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const counts = passportCounts(record);
  const badges = useMemo(() => passportBadges(record), [record]);
  const slices = useMemo(() => radarSlices(record), [record]);
  const values = useMemo(() => radarValues(slices), [slices]);
  useEffect(() => {
    document.title = "Your anime passport · AniWorth";
    document
      .querySelector('meta[name="robots"]')
      ?.setAttribute("content", "noindex, follow");
  }, []);
  useEffect(() => {
    if (location.hash === "#connect") {
      const panel = document.querySelector(".personal-import-panel");
      if (panel) panel.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [location.hash]);
  const active = counts.viewed + counts.saved + counts.rated > 0;
  const points = radarPoints(values, RADAR_RADIUS, RADAR_CENTER);
  const axes = radarAxes(
    slices.length || 1,
    RADAR_RADIUS,
    RADAR_CENTER,
  ).slice(0, slices.length);
  return (
    <main className="container page passport-page" aria-labelledby="passport-title">
      <div className="passport-hero">
        <div>
          <div className="eyebrow">ANIWORTH / PASSPORT</div>
          <h1 id="passport-title">{tr("Your anime passport")}</h1>
          <p className="lead">
            {tr("A private journal of what you open, save and rate on AniWorth.")}
          </p>
          <p className="muted">
            {tr("Everything stays in this browser: no account, no server storage.")}
          </p>
        </div>
        <img
          className="passport-hero-mark"
          src={catMark}
          alt=""
          width="180"
          height="180"
          loading="lazy"
        />
      </div>
      <PersonalImportPanel />
      {!active && (
        <section className="panel passport-empty" role="status">
          <Stamp size={22} aria-hidden="true" />
          <p>
            {tr(
              "Your passport is blank. Open anime pages, save titles and rate them to fill it in.",
            )}
          </p>
          <Link className="button primary" to="/discover">
            {tr("Discover anime")}
          </Link>
        </section>
      )}
      {active && (
        <>
          <div className="passport-stats">
            <div className="passport-stat">
              <strong>{counts.viewed}</strong>
              <span>{tr("Viewed")}</span>
            </div>
            <div className="passport-stat">
              <strong>{counts.saved}</strong>
              <span>{tr("Saved")}</span>
            </div>
            <div className="passport-stat">
              <strong>{counts.rated}</strong>
              <span>{tr("Rated")}</span>
            </div>
          </div>
          <div className="passport-grid">
          <section className="panel passport-radar" aria-labelledby="passport-radar-title">
            <h2 id="passport-radar-title">{tr("Your genre radar")}</h2>
            {slices.length ? (
              <>
                <svg
                  className="passport-radar-svg"
                  viewBox={`0 0 ${RADAR_SIZE} ${RADAR_SIZE}`}
                  width={RADAR_SIZE}
                  height={RADAR_SIZE}
                  role="img"
                  aria-label={tr(
                    "Radar chart of your {0} most common genres: {1}",
                    [
                      String(slices.length),
                      slices
                        .map((slice) => `${slice.genre} (${slice.count})`)
                        .join(", "),
                    ],
                  )}
                >
                  <circle
                    cx={RADAR_CENTER}
                    cy={RADAR_CENTER}
                    r={RADAR_RADIUS}
                    className="passport-radar-web"
                  />
                  {axes.map((point, index) => {
                    const [x, y] = point.split(",").map(Number);
                    return (
                      <line
                        key={slices[index].genre}
                        x1={RADAR_CENTER}
                        y1={RADAR_CENTER}
                        x2={x}
                        y2={y}
                        className="passport-radar-web"
                      />
                    );
                  })}
                  <polygon
                    points={points}
                    className="passport-radar-area"
                  />
                  {slices.map((slice, index) => {
                    const step = (Math.PI * 2) / slices.length;
                    const angle = -Math.PI / 2 + step * index;
                    const x =
                      RADAR_CENTER + Math.cos(angle) * (RADAR_RADIUS + 26);
                    const y =
                      RADAR_CENTER + Math.sin(angle) * (RADAR_RADIUS + 26);
                    return (
                      <text
                        key={slice.genre}
                        x={x}
                        y={y}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="passport-radar-label"
                      >
                        {slice.genre}
                      </text>
                    );
                  })}
                </svg>
                <ul className="passport-radar-list">
                  {slices.map((slice) => (
                    <li key={slice.genre}>
                      {slice.genre} — {slice.count}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="muted">
                {tr(
                  "Open or save a few more anime to reveal your genre radar.",
                )}
              </p>
            )}
          </section>
          <section className="panel passport-badges" aria-labelledby="passport-badges-title">
            <h2 id="passport-badges-title">{tr("Badges")}</h2>
            <div className="passport-badge-grid">
              {badges.map((badge) => (
                <div
                  key={badge.id}
                  className={`passport-badge${badge.achieved ? " achieved" : ""}`}
                >
                  <Award size={20} aria-hidden="true" />
                  <strong>{badge.label}</strong>
                  <small>{badge.description}</small>
                  <div
                    className="passport-badge-progress"
                    role="progressbar"
                    aria-valuenow={Math.min(badge.current, badge.target)}
                    aria-valuemin={0}
                    aria-valuemax={badge.target}
                    aria-label={badge.label}
                  >
                    <span
                      style={{
                        width: `${Math.min(100, (badge.current / badge.target) * 100)}%`,
                      }}
                    />
                  </div>
                  <small className="muted">
                    {tr("{0} of {1}", [
                      String(Math.min(badge.current, badge.target)),
                      String(badge.target),
                    ])}
                  </small>
                </div>
              ))}
            </div>
          </section>
          </div>
          <section className="panel passport-history" aria-labelledby="passport-history-title">
            <h2 id="passport-history-title">{tr("Recently viewed")}</h2>
            <ul className="passport-history-list">
              {[...record.viewed]
                .sort((left, right) => right.viewedAt.localeCompare(left.viewedAt))
                .slice(0, 8)
                .map((entry) => (
                  <li key={entry.id}>
                    <Link to={entry.publicPath}>{entry.title}</Link>
                  </li>
                ))}
            </ul>
          </section>
        </>
      )}
      <section className="panel passport-data" aria-labelledby="passport-data-title">
        <h2 id="passport-data-title">{tr("Your data")}</h2>
        <p className="muted">
          {tr(
            "The passport lives only in this browser. Export a copy to move it to another device, or clear it at any time.",
          )}
        </p>
        <div className="passport-data-actions">
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              const blob = new Blob([passportStore.export()], {
                type: "application/json",
              });
              const url = URL.createObjectURL(blob);
              const anchor = document.createElement("a");
              anchor.href = url;
              anchor.download = "aniworth-passport.json";
              anchor.click();
              URL.revokeObjectURL(url);
            }}
          >
            <Download size={16} aria-hidden="true" />
            {tr("Export JSON")}
          </button>
          <button
            type="button"
            className="button secondary"
            onClick={() => fileInput.current?.click()}
          >
            <Upload size={16} aria-hidden="true" />
            {tr("Import JSON")}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              setImportError("");
              if (!file) return;
              void file.text().then((text) => {
                try {
                  const parsed = parsePassport(JSON.parse(text));
                  if (!parsed) {
                    setImportError(
                      tr("This file is not a valid AniWorth passport export."),
                    );
                    return;
                  }
                  passportStore.replace(parsed);
                } catch {
                  setImportError(
                    tr("This file could not be read as JSON."),
                  );
                }
              });
            }}
          />
          {confirmClear ? (
            <div className="passport-clear-confirm">
              <span>{tr("Erase everything stored in this browser?")}</span>
              <button
                type="button"
                className="button danger"
                onClick={() => {
                  passportStore.clear();
                  setConfirmClear(false);
                }}
              >
                {tr("Yes, erase my passport")}
              </button>
              <button
                type="button"
                className="button ghost"
                onClick={() => setConfirmClear(false)}
              >
                {tr("Cancel")}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="button ghost passport-clear"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={16} aria-hidden="true" />
              {tr("Clear my passport")}
            </button>
          )}
        </div>
        {importError && (
          <p className="form-error" role="alert">
            {importError}
          </p>
        )}
      </section>
      <section className="panel passport-share" aria-labelledby="passport-share-title">
        <h2 id="passport-share-title">{tr("Share your passport")}</h2>
        <p className="muted">
          {tr(
            "Generates an image from your local data. The file is created in your browser; nothing is uploaded.",
          )}
        </p>
        <button
          type="button"
          className="button primary"
          disabled={!active}
          onClick={() => {
            const canvas = document.createElement("canvas");
            drawPassportCard(canvas, counts, slices, badges);
            const anchor = document.createElement("a");
            anchor.href = canvas.toDataURL("image/png");
            anchor.download = "aniworth-passport.png";
            anchor.click();
          }}
        >
          {tr("Download PNG")}
        </button>
      </section>
      <p className="muted small">
        {tr(
          "Saved anime and ratings are private and never influence other visitors.",
        )}
      </p>
    </main>
  );
}
