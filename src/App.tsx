import { isLocale, setLocale, tr, t, useLocale } from "./i18n";
import { LanguageSelector } from "./LanguageSelector";
import { DiscoveryNav } from "./DiscoveryNav";
import { HomeBackdrop } from "./HomeBackdrop";
import { HomeDiscovery } from "./HomeDiscovery";
import { AnimeRoulette } from "./AnimeRoulette";
import { FloatingTools } from "./FloatingTools";
import { useAccount } from "./auth";
import { useAPI, type Config } from "./api";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  CONTACT_PHONE_DISPLAY,
} from "./shared/contact";
import {
  configureAnalytics,
  denyAnalyticsConsent,
  grantAnalyticsConsent,
  trackPageView,
} from "./analytics";
import logo from "./assets/aniworth-logo-360.webp";
import logoLarge from "./assets/aniworth-logo-720.webp";
import catMark from "./assets/aniworth-cat-mark.png";
import { Component, lazy, Suspense, useEffect, useState } from "react";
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
const AffiliateDisclosurePage = lazy(
  () => import("./pages/AffiliateDisclosurePage"),
);
const PremiumPage = lazy(() => import("./pages/PremiumPage"));
const AccountPage = lazy(() => import("./pages/AccountPage"));
const GuidesPage = lazy(() => import("./pages/GuidesPage"));
const GuidePage = lazy(() => import("./pages/GuidePage"));
const PulsePage = lazy(() => import("./pages/PulsePage"));
const PulseArticlePage = lazy(() => import("./pages/PulseArticlePage"));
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
    document.title = tr("AniWorth — Avis, notes et recommandations d'anime sourcées");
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
      <HomeDiscovery />
    </>
  );
}

function SupportRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const previousResult = params.get("stripe");
  if (previousResult === "success" || previousResult === "cancel") {
    params.set("stripe", `donation-${previousResult}`);
    params.delete("session_id");
  }
  const search = params.toString();
  return <Navigate to={`/premium${search ? `?${search}` : ""}`} replace />;
}

function Shell() {
  const selectedLocale = useLocale();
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
    const params = new URLSearchParams(location.search);
    const requested = params.get("lang");
    const pageLocale = isLocale(requested) ? requested : selectedLocale;
    const editorialPage = /^\/(guides|pulse)(\/|$)/.test(location.pathname);
    document.documentElement.lang = editorialPage ? "en" : pageLocale;
    document.documentElement.dir =
      editorialPage || pageLocale !== "ar" ? "ltr" : "rtl";
    if (editorialPage) {
      // Guides and Anime Pulse are English-only editorial. Keep the canonical
      // URL query-free and do not add a language parameter while browsing.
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
      return;
    }
    if (requested && !isLocale(requested)) {
      params.set("lang", selectedLocale);
      navigate(
        { pathname: location.pathname, search: params.toString() },
        { replace: true },
      );
    } else if (requested && requested !== selectedLocale) {
      // URL language is crawlable and takes precedence over the saved preference.
      if (isLocale(requested)) setLocale(requested);
    } else if (!requested) {
      if (selectedLocale === "fr") params.delete("lang");
      else params.set("lang", selectedLocale);
      navigate(
        { pathname: location.pathname, search: params.toString() },
        { replace: true },
      );
    }
    const canonical = new URL(location.pathname, window.location.origin);
    if (pageLocale === "fr") canonical.searchParams.delete("lang");
    else canonical.searchParams.set("lang", pageLocale);
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.append(link);
    }
    link.href = canonical.href;
  }, [location.pathname, location.search, selectedLocale, navigate]);
  useEffect(() => {
    if (
      location.pathname.startsWith("/anime/") ||
      /^\/(guides|pulse)(\/|$)/.test(location.pathname)
    ) return;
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
      "/contact": tr(
        "Contactez AniWorth par email ou téléphone pour une question, une suggestion ou un problème. Nous répondons sous 48 heures.",
      ),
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
  }, [selectedLocale, location.pathname]);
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
  const isHome = location.pathname === "/";
  const onDetail = location.pathname.startsWith("/anime/");
  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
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
            <NavLink to="/" end>
              {tr("Accueil") + " "}
            </NavLink>
            <NavLink to="/discover">{t("discover")}</NavLink>
            <DiscoveryNav />
            <NavLink to="/premium">{tr("Premium")}</NavLink>
            {account.enabled && (
              <NavLink to="/account" className="account-nav-link">
                {tr(account.user ? "My account" : "Sign in")}
              </NavLink>
            )}
          </nav>
          <div className="header-actions">
            <LanguageSelector />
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
            <Link to="/">{tr("Accueil")}</Link>
            <Link to="/discover">{t("discover")}</Link>
            <DiscoveryNav mobile />
            <Link to="/premium">{tr("Premium")}</Link>
            <Link to="/sources">{tr("Sources et \u00E9tat")}</Link>
            {account.enabled && (
              <Link to="/account">
                {tr(account.user ? "My account" : "Sign in")}
              </Link>
            )}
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
                element={<AffiliateDisclosurePage />}
              />
              <Route path="/support" element={<SupportRedirect />} />
              <Route path="/premium" element={<PremiumPage />} />
              <Route path="/anime/:id" element={<DetailPage />} />
              <Route path="/account" element={<AccountPage />} />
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
                <Link to="/premium">{tr("Support AniWorth")}</Link>
                <Link to="/guides">{tr("Guides")}</Link>
                <Link to="/pulse">Anime Pulse</Link>
                <Link to="/about">{tr("\u00C0 propos")}</Link>
                <Link to="/contact">{tr("Contact")}</Link>
                <a href={`mailto:${config.data?.contactEmail || CONTACT_EMAIL}`}>
                  {config.data?.contactEmail || CONTACT_EMAIL}
                </a>
                <a href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE_DISPLAY}</a>
                <Link to="/affiliate-disclosure">
                  {tr("Divulgation d’affiliation")}
                </Link>
                <Link to="/legal">{tr("Mentions légales")}</Link>
                <Link to="/sources">{tr("Sources")}</Link>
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
              {config.data?.affiliate?.enabled && (
                <span className="amazon-disclosure">
                  {tr(
                    "En tant que Partenaire Amazon, je réalise un bénéfice sur les achats remplissant les conditions requises.",
                  )}
                </span>
              )}
              <span>
                {tr("Données fournies par MyAnimeList via Tenrai.")}{" "}
                <a
                  href="https://myanimelist.net"
                  target="_blank"
                  rel="noreferrer"
                >
                  MyAnimeList
                </a>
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
