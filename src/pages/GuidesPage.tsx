import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { guides } from "../shared/guides";

export default function GuidesPage() {
  useEffect(() => {
    document.title = "Anime guides — AniWorth";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        "Practical anime guides: find shows like the ones you loved, compare tones and decide what to watch next.",
      );
  }, []);

  return (
    <main className="container page guides-page">
      <header className="guides-hero">
        <div className="eyebrow">ANIWORTH / GUIDES</div>
        <h1>Find the next show without guessing</h1>
        <p className="lead">
          Short, opinionated guides built around what you actually liked:
          tone, pacing, setting and the kind of story you want next.
        </p>
      </header>
      <section className="guides-grid" aria-label="Anime guides">
        {guides.map((guide) => (
          <article className="guide-card" key={guide.slug}>
            <img
              className="guide-card-image"
              src={guide.image}
              alt=""
              width="1200"
              height="630"
              loading="lazy"
            />
            <h2>{guide.title}</h2>
            <p>{guide.description}</p>
            <Link className="button secondary" to={`/guides/${guide.slug}`}>
              Read the guide
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </article>
        ))}
      </section>
    </main>
  );
}
