import { useEffect } from "react";
import { Link } from "react-router-dom";

export default function AffiliateDisclosurePage() {
  useEffect(() => {
    document.title = "Affiliate disclosure — AniWorth";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        "How AniWorth uses affiliate links, including Amazon Associates, and what that means for you.",
      );
  }, []);

  return (
    <main className="container page prose">
      <div className="eyebrow">ANIWORTH / DISCLOSURE</div>
      <h1>Affiliate disclosure</h1>
      <p className="lead">
        Some links on AniWorth are affiliate links. If you buy through them, we
        may earn a commission at no extra cost to you.
      </p>

      <h2>Amazon Associates</h2>
      <p>
        AniWorth is a participant in the Amazon Associates Programme. As an
        Amazon Associate, AniWorth earns from qualifying purchases.
      </p>

      <h2>What this means</h2>
      <p>
        Affiliate links never change the price you pay. They do not decide which
        anime we cover or how we describe them. We only add them where a
        purchase link is genuinely useful.
      </p>

      <h2>Where you will see them</h2>
      <p>
        Amazon links appear on anime pages and in guides, marked with a small{" "}
        <span className="affiliate-badge">Affiliate</span> badge. Crunchyroll
        links are official catalogue searches, not affiliate links.
      </p>

      <h2>Questions</h2>
      <p>
        If anything is unclear, use the{" "}
        <Link className="text-link" to="/contact">
          contact page
        </Link>{" "}
        or email{" "}
        <a className="text-link" href="mailto:contact@aniworth.com">
          contact@aniworth.com
        </a>
        .
      </p>
    </main>
  );
}
