import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  BrainCircuit,
  Fingerprint,
  Heart,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { tr } from "./i18n";
import adventure from "./assets/home-adventure-1672.webp";
import adventureSmall from "./assets/home-adventure-960.webp";
import nightCity from "./assets/home-night-city-1672.webp";
import nightCitySmall from "./assets/home-night-city-960.webp";
import fantasy from "./assets/home-fantasy-1672.webp";
import fantasySmall from "./assets/home-fantasy-960.webp";
import catMark from "./assets/aniworth-cat-mark.png";

export function PremiumHero() {
  return (
    <section className="premium-hero" aria-labelledby="premium-title">
      <img
        className="premium-hero-image"
        src={adventure}
        srcSet={`${adventureSmall} 960w, ${adventure} 1672w`}
        sizes="100vw"
        alt=""
        width="1672"
        height="941"
        fetchPriority="high"
      />
      <div className="premium-hero-shade" aria-hidden="true" />
      <div className="premium-hero-sparks" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <span
            key={i}
            style={{ left: `${12 + i * 11}%`, animationDelay: `${i * -1.3}s` }}
          />
        ))}
      </div>
      <div className="container premium-hero-inner">
        <div className="premium-hero-copy">
          <div className="premium-eyebrow">
            <Sparkles size={12} aria-hidden="true" />{" "}
            {tr("FOR YOUR NEXT GREAT ANIME")}
          </div>
          <h1 id="premium-title">
            AniWorth <span>Premium</span>
          </h1>
          <p className="premium-hero-tagline">
            {tr("Your taste. Your next arc.")}
          </p>
          <p className="lead">
            {tr(
              "Unlock the personal side of AniWorth: AI verdicts shaped by your own taste, not just the crowd.",
            )}
          </p>
          <div className="premium-hero-actions">
            <a className="premium-hero-cta" href="#premium-plans">
              {tr("Explore Premium")} <ArrowDown size={15} aria-hidden="true" />
            </a>
            <a
              className="premium-hero-support-link"
              href="#premium-support-title"
            >
              {tr("Or support the journey")}{" "}
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
          <p className="premium-hero-trust">
            <ShieldCheck size={13} aria-hidden="true" />{" "}
            {tr("One payment. No automatic renewal.")}
          </p>
        </div>
        <div className="premium-hero-pass-scene" aria-hidden="true">
          <span className="premium-pass-orbit" />
          <span className="premium-pass-orbit premium-pass-orbit-inner" />
          <div className="premium-hero-pass">
            <span className="premium-pass-top">
              <img src={catMark} alt="" width="512" height="512" />
              <span>ANIWORTH / PERSONAL EDITION</span>
              <Sparkles size={17} />
            </span>
            <span className="premium-pass-word">
              Premium<span>✦</span>
            </span>
            <span className="premium-pass-line" />
            <span className="premium-pass-bottom">
              <span>A LITTLE MORE YOU.</span>
              <span>YOUR NEXT ARC ↗</span>
            </span>
          </div>
          <span className="premium-pass-caption">
            NOT JUST THE CROWD. YOUR KIND OF ANIME.
          </span>
        </div>
      </div>
    </section>
  );
}

export function PremiumBenefits() {
  const benefits = [
    {
      icon: BrainCircuit,
      number: "01",
      title: "A verdict that gets you",
      text: "Go beyond the crowd’s score with an AI verdict shaped by your taste.",
    },
    {
      icon: Fingerprint,
      number: "02",
      title: "Find your kind of story",
      text: "See how an anime fits your own taste profile with a personal affinity score.",
    },
    {
      icon: BookOpen,
      number: "03",
      title: "Look beneath the surface",
      text: "Explore the story, pacing and direction with deeper editorial analysis.",
    },
  ];
  return (
    <section
      className="premium-benefits"
      aria-labelledby="premium-benefits-title"
    >
      <div className="premium-section-heading">
        <div>
          <span className="premium-eyebrow">{tr("BEYOND THE WATCHLIST")}</span>
          <h2 id="premium-benefits-title">
            {tr("Less guessing. More connection.")}
          </h2>
        </div>
        <p>
          {tr(
            "The public verdict tells you what people think. Premium helps you find what speaks to you.",
          )}
        </p>
      </div>
      <div className="premium-benefit-grid">
        {benefits.map(({ icon: Icon, number, title, text }) => (
          <article className="premium-benefit" key={number}>
            <div>
              <Icon size={23} aria-hidden="true" />
              <span aria-hidden="true">{number}</span>
            </div>
            <h3>{tr(title)}</h3>
            <p>{tr(text)}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function PremiumCardArtwork({ support = false }: { support?: boolean }) {
  return (
    <div
      className={`premium-card-artwork${support ? " premium-card-artwork-support" : ""}`}
      aria-hidden="true"
    >
      <img
        className="premium-card-image"
        src={support ? fantasySmall : nightCitySmall}
        srcSet={
          support
            ? `${fantasySmall} 960w, ${fantasy} 1672w`
            : `${nightCitySmall} 960w, ${nightCity} 1672w`
        }
        sizes="(max-width: 760px) 100vw, 600px"
        alt=""
        width="1672"
        height="941"
        loading="lazy"
        decoding="async"
      />
      <span className="premium-card-artwork-shade" />
      <span className="premium-card-artwork-orbit" />
      <span className="premium-card-emblem">
        {support ? (
          <Heart size={27} strokeWidth={1.4} />
        ) : (
          <Sparkles size={27} strokeWidth={1.4} />
        )}
      </span>
      <span className="premium-card-artwork-label">
        {support ? "KEEP THE ADVENTURE ALIVE" : "YOUR PERSONAL ANIME UNIVERSE"}
      </span>
      <span className="premium-card-artwork-index">
        {support ? "02 / SUPPORT" : "01 / PREMIUM"}
      </span>
    </div>
  );
}
