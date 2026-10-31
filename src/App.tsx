import { tr, t, useLocale } from "./i18n";
import { HomeBackdrop } from "./HomeBackdrop";
import { AnimeRoulette } from "./AnimeRoulette";
import { FloatingTools } from "./FloatingTools";
import { useAccount } from "./auth";
import { useAPI, type Config } from "./api";
import {
  configureAnalytics,
  denyAnalyticsConsent,
  grantAnalyticsConsent,
  trackPageView,
} from "./analytics";
import logo from "./assets/aniworth-logo-360.webp";
import logoLarge from "./assets/aniworth-logo-720.webp";
import catMark from "./assets/aniworth-cat-mark.png";
import { Component, lazy, Suspense, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Empty, Loading, SearchBox } from "./components";
const SearchPage = lazy(() => import("./pages/SearchPage"));
const DetailPage = lazy(() => import("./pages/DetailPage"));
const InfoPage = lazy(() => import("./pages/InfoPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const GuidesPage = lazy(() => import("./pages/GuidesPage"));
const GuidePage = lazy(() => import("./pages/GuidePage"));
const PulsePage = lazy(() => import("./pages/PulsePage"));
const PulseArticlePage = lazy(() => import("./pages/PulseArticlePage"));
const PassportPage = lazy(() => import("./pages/PassportPage"));
const MethodologyPage = lazy(() => import("./pages/MethodologyPage"));
const ComparePage = lazy(() => import("./pages/ComparePage"));
class ErrorBoundary extends Component<
  {
    children: ReactNode;
  },
  {
    error: boolean;
  }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <main className="container">
        <Empty
          title={tr("Un probl\u00E8me d\u2019affichage est survenu")}
          text={tr("Rechargez la page pour r\u00E9essayer.")}
        />
        <button onClick={() => window.location.reload()}>
          {tr("Recharger")}
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
function ConsentNotice() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    setVisible(localStorage.getItem("cookie-consent") === null);
  }, []);
  if (!visible) return null;
  return (
    <aside
      className="consent-notice"
      role="dialog"
      aria-label={tr("Confidentialité")}
    >
      <p>
        {tr("AniWorth n’utilise les cookies de mesure qu’avec votre accord.")}
      </p>
      <div>
        <button
          className="button secondary"
          onClick={() => {
            denyAnalyticsConsent();
            setVisible(false);
          }}
        >
          {tr("Refuser")}
        </button>
        <button
          className="button primary"
          onClick={() => {
            grantAnalyticsConsent();
            setVisible(false);
          }}
        >
          {tr("Accepter")}
        </button>
      </div>
    </aside>
  );
}
export function Home() {
  const language = useLocale();
  useEffect(() => {
    document.title = tr("AniWorth | Avis, notes et recommandations d'anime sourcées");
  }, [language]);
  return (
    <>
      <section className="search-screen" aria-label={tr("Rechercher un anime")}>
        <HomeBackdrop />
        <div className="search-shade" aria-hidden="true" />
        <div className="search-stage">
          <h1 className="sr-only">
            {tr("Avis, notes et recommandations d'anime")}
          </h1>
          <SearchBox large placeholder={tr("Écrivez le nom d’un anime…")} />
        </div>
      </section>
    </>
  );
}

function Shell() {
  const language = useLocale();
  const account = useAccount();
  const config = useAPI<Config>("/config");
  const location = useLocation();
  const navigate = useNavigate();
  const measurementId = config.data?.analytics?.measurementId;
  useEffect(() => {
    configureAnalytics(measurementId);
  }, [measurementId]);
  useEffect(() => {
    trackPageView(location.pathname + location.search);
  }, [location.pathname, location.search, measurementId]);
  useEffect(() => {
    // The public site is English-only for now. Remove legacy language
    // parameters so every canonical URL stays query-free.
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
    const params = new URLSearchParams(location.search);
    if (params.has("lang")) {
      params.delete("lang");
      navigate(
        { pathname: location.pathname, search: params.toString() },
        { replace: true },
      );
    }
    const canonical = new URL(location.pathname, window.location.origin);
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.append(link);
    }
    link.href = canonical.href;
  }, [location.pathname, location.search, navigate]);
  useEffect(() => {
    if (
      location.pathname.startsWith("/anime/") ||
      /^\/(guides|pulse)(\/|$)/.test(location.pathname)
    )
      return;
    const description = {
      "/": tr(
        "AniWorth compare les notes du public, les avis sourcés et les anime similaires pour vous aider à choisir votre prochain anime en toute confiance.",
      ),
      "/discover": tr(
        "Recherchez des anime par titre, genre, histoire et note, puis comparez les perspectives du public et les sources sur AniWorth.",
      ),
      "/guides": tr(
        "Guides pratiques pour trouver des anime similaires à ceux que vous aimez, comparer les tons et choisir votre prochain visionnage.",
      ),
      "/about": tr(
        "AniWorth vous aide à décider si un anime mérite votre temps grâce à des sources transparentes et au contexte du public.",
      ),
      "/sources": tr(
        "Découvrez d'où viennent les notes, les avis et les informations du catalogue AniWorth, ainsi que les limites actuelles des données.",
      ),
      "/contact": "Contact AniWorth with a question, suggestion or issue.",
    }[location.pathname];
    if (!description) return;
    const meta = document.querySelector('meta[name="description"]');
    meta?.setAttribute("content", description);
    document
      .querySelector('meta[property="og:title"]')
      ?.setAttribute("content", document.title);
    document
      .querySelector('meta[property="og:description"]')
      ?.setAttribute("content", description);
  }, [language, location.pathname]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.inputMode = "pointer";
    const pointer = () => {
      root.dataset.inputMode = "pointer";
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Tab") root.dataset.inputMode = "keyboard";
    };
    document.addEventListener("pointerdown", pointer, true);
    document.addEventListener("keydown", keyboard, true);
    return () => {
      document.removeEventListener("pointerdown", pointer, true);
      document.removeEventListener("keydown", keyboard, true);
    };
  }, []);
  const [menu, setMenu] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpRef = useRef<HTMLDivElement>(null);
  const isHome = location.pathname === "/";
  const onDetail = location.pathname.startsWith("/anime/");
  // Legal and transparency pages stay in the footer and the help menu. They
  // are public but not part of the primary navigation.
  const primaryLinks = [
    { to: "/", label: tr("Accueil"), end: true },
    { to: "/discover", label: t("discover") },
    { to: "/compare", label: "Anime vs Anime" },
    { to: "/guides", label: tr("Guides") },
    { to: "/pulse", label: "Anime Pulse" },
  ];
  const helpLinks = [
    { to: "/about", label: tr("\u00C0 propos") },
    { to: "/contact", label: tr("Contact") },
    { to: "/methodology", label: tr("M\u00E9thodologie") },
    { to: "/sources", label: tr("Sources et \u00E9tat") },
    { to: "/legal", label: tr("Mentions l\u00E9gales") },
    { to: "/privacy", label: tr("Confidentialit\u00E9") },
    { to: "/terms", label: tr("Conditions") },
  ];
  useEffect(() => {
    setMenu(false);
    setHelpOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    if (!helpOpen) return;
    const closeOnPointer = (event: PointerEvent) => {
      if (!helpRef.current?.contains(event.target as Node)) setHelpOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHelpOpen(false);
    };
    document.addEventListener("pointerdown", closeOnPointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnPointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [helpOpen]);
  return (
    <div
      className={`${isHome ? "site-shell home-mode" : "site-shell"}${onDetail ? " detail-mode" : ""}${account.enabled ? " accounts-enabled" : ""}`}
    >
      <a className="skip-link" href="#main">
        {tr("Aller au contenu") + " "}
      </a>
      <header className={onDetail ? "has-search" : undefined}>
        <div className="container header-inner">
          <div className="header-brand-search">
            <Link className="brand" to="/" aria-label={tr("AniWorth accueil")}>
              <img
                className="brand-mark"
                src={catMark}
                alt=""
                width="512"
                height="512"
              />
              <img
                className="brand-logo"
                src={logo}
                srcSet={`${logo} 360w, ${logoLarge} 720w`}
                sizes="(max-width: 360px) 112px, (max-width: 760px) 132px, 156px"
                alt="AniWorth"
                width="2172"
                height="724"
              />
            </Link>
          </div>
          <nav className="desktop-nav" aria-label={tr("Navigation principale")}>
            {primaryLinks.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end}>
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="header-actions">
            <div
              className="nav-help"
              ref={helpRef}
              onMouseEnter={() => setHelpOpen(true)}
              onMouseLeave={() => setHelpOpen(false)}
              onBlur={(event) => {
                if (
                  !event.currentTarget.contains(
                    event.relatedTarget as Node | null,
                  )
                )
                  setHelpOpen(false);
              }}
            >
              <button
                type="button"
                className="nav-help-toggle"
                aria-label="Help and information"
                aria-expanded={helpOpen}
                aria-controls="nav-help-menu"
                title="Help and information"
                onClick={() => setHelpOpen(true)}
              >
                <span aria-hidden="true">?</span>
              </button>
              <nav
                id="nav-help-menu"
                className={`nav-help-menu${helpOpen ? " open" : ""}`}
                aria-label="Help and information"
              >
                {helpLinks.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={() => setHelpOpen(false)}
                  >
                    {link.label}
                  </NavLink>
                ))}
              </nav>
            </div>
            <button
              className="mobile-toggle"
              aria-label={menu ? tr("Fermer le menu") : tr("Ouvrir le menu")}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? tr("Fermer") : tr("Menu")}
            </button>
          </div>
        </div>
        {onDetail && (
          <div className="container header-search-row">
            <SearchBox compact placeholder={tr("Chercher un autre anime…")} />
          </div>
        )}
        {menu && (
          <nav className="mobile-nav" aria-label={tr("Navigation mobile")}>
            {primaryLinks.map((link) => (
              <Link key={link.to} to={link.to}>
                {link.label}
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main id="main">
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="container">
                <Loading />
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/discover" element={<SearchPage discover />} />
              <Route path="/guides" element={<GuidesPage />} />
              <Route path="/guides/:slug" element={<GuidePage />} />
              <Route path="/pulse" element={<PulsePage />} />
              <Route path="/pulse/:slug" element={<PulseArticlePage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route
                path="/affiliate-disclosure"
                element={<Navigate to="/" replace />}
              />
              <Route path="/support" element={<Navigate to="/" replace />} />
              <Route path="/premium" element={<Navigate to="/" replace />} />
              <Route
                path="/anime"
                element={<Navigate to="/discover" replace />}
              />
              <Route path="/anime/:id" element={<DetailPage />} />
              <Route path="/methodology" element={<MethodologyPage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/compare/:matchup" element={<ComparePage />} />
              <Route path="/account" element={<Navigate to="/" replace />} />
              <Route path="/passport" element={<PassportPage />} />
              {["about", "privacy", "legal", "terms", "sources"].map((p) => (
                <Route key={p} path={"/" + p} element={<InfoPage page={p} />} />
              ))}
              <Route
                path="*"
                element={
                  <div className="container">
                    <Empty
                      title={tr("Cette page n\u2019existe pas")}
                      text={tr(
                        "Retrouvez vos prochaines d\u00E9couvertes depuis l\u2019accueil ou la recherche.",
                      )}
                    />
                    <Link to="/" className="button">
                      {tr("Retour \u00E0 l\u2019accueil") + " "}
                    </Link>
                  </div>
                }
              />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      {!isHome && (
        <footer>
          <div className="container">
            <div className="footer-top">
              <div>
                <Link
                  to="/"
                  className="brand"
                  aria-label={tr("AniWorth accueil")}
                >
                  <img
                    className="brand-mark"
                    src={catMark}
                    alt=""
                    width="512"
                    height="512"
                    loading="lazy"
                  />
                  <img
                    className="brand-logo"
                    src={logo}
                    srcSet={`${logo} 360w, ${logoLarge} 720w`}
                    sizes="175px"
                    alt="AniWorth"
                    width="2172"
                    height="724"
                    loading="lazy"
                  />
                </Link>
                <p>{tr("Chaque avis ouvre une nouvelle perspective.")}</p>
              </div>
              <div className="footer-links">
                <Link to="/guides">{tr("Guides")}</Link>
                <Link to="/pulse">Anime Pulse</Link>
                <Link to="/about">{tr("\u00C0 propos")}</Link>
                <Link to="/contact">{tr("Contact")}</Link>
                <Link to="/legal">{tr("Mentions légales")}</Link>
                <Link to="/sources">{tr("Sources")}</Link>
                <Link to="/methodology">{tr("Méthodologie")}</Link>
                <Link to="/privacy">{tr("Confidentialit\u00E9")}</Link>
                <Link to="/terms">{tr("Conditions")}</Link>
              </div>
            </div>
            <div className="footer-bottom">
              <span>
                © {new Date().getFullYear()}
                {tr("AniWorth. Une d\u00E9couverte \u00E9clair\u00E9e.") + " "}
              </span>
              <Link to="/sources">{tr("\u00C9tat des services") + " "}</Link>
              <span>{tr("Fait pour les curieux.")}</span>
              <span>
                {tr(
                  "Données fournies par MyAnimeList, AniList, Kitsu et Jikan.",
                )}
              </span>
            </div>
          </div>
        </footer>
      )}
      <FloatingTools />
      <AnimeRoulette />
      <ConsentNotice />
    </div>
  );
}
export default function App() {
  return <Shell />;
}
