import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { tr, useLocale } from "./i18n";
import { homeSeoContent } from "./shared/home-seo";

function RevealedHeading() {
  const language = useLocale();
  const heading = tr(homeSeoContent.heading);
  const root = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const words = root.current?.querySelectorAll<HTMLElement>("[data-home-seo-word]");
    if (!words?.length || typeof IntersectionObserver === "undefined") {
      words?.forEach((word) => word.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -20% 0px", threshold: 0.7 },
    );
    words.forEach((word) => observer.observe(word));
    return () => observer.disconnect();
  }, [heading, language]);

  return (
    <h2 ref={root} id="home-seo-title" aria-label={heading}>
      {heading.split(/\s+/).map((word, index) => (
        <span
          aria-hidden="true"
          data-home-seo-word
          key={`${word}-${index}`}
          style={{ "--word-index": index } as React.CSSProperties}
        >
          {word}{" "}
        </span>
      ))}
    </h2>
  );
}

export function HomeSEO() {
  useLocale();
  return (
    <section className="home-seo" aria-labelledby="home-seo-title">
      <div className="container">
        <header className="home-seo-intro">
          <p className="eyebrow">{homeSeoContent.eyebrow}</p>
          <RevealedHeading />
          <p className="lead">{tr(homeSeoContent.introduction)}</p>
        </header>

        <section
          className="home-seo-method"
          aria-labelledby="home-seo-method-title"
        >
          <h2 id="home-seo-method-title">{tr(homeSeoContent.methodHeading)}</h2>
          <div className="home-seo-principles">
            {homeSeoContent.principles.map((principle) => (
              <article key={principle.heading}>
                <h3>{tr(principle.heading)}</h3>
                <p>{tr(principle.text)}</p>
              </article>
            ))}
          </div>
        </section>

        <nav className="home-seo-links" aria-label={tr(homeSeoContent.linksHeading)}>
          {homeSeoContent.links.map((link) => (
            <Link key={link.href} to={link.href}>
              {tr(link.label)}
            </Link>
          ))}
        </nav>

        <aside className="home-seo-trust" aria-labelledby="home-seo-trust-title">
          <div>
            <h2 id="home-seo-trust-title">{tr(homeSeoContent.trustHeading)}</h2>
            <p>{tr(homeSeoContent.trustText)}</p>
          </div>
          <div>
            <p>{tr(homeSeoContent.editorialNote)}</p>
            <p>{tr(homeSeoContent.sourceText)}</p>
            <Link className="text-link" to="/about">
              {tr(homeSeoContent.methodLink)}
            </Link>
          </div>
        </aside>
      </div>
    </section>
  );
}
