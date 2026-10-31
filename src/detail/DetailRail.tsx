import { useEffect, useState } from "react";

const LINKS = [
  { href: "#worth-score-section", label: "Worth It Score" },
  { href: "#quick-answers", label: "Quick answers" },
  { href: "#time-section", label: "Time investment" },
  { href: "#criteria-section", label: "Seven criteria" },
  { href: "#evidence-section", label: "Review evidence" },
  { href: "#watch-section", label: "Where to watch" },
  { href: "#related-section", label: "Related anime" },
];

/** Sticky in-page navigation with an orange accent and scroll-spy highlight. */
export function DetailRail({ hasRelated }: { hasRelated: boolean }) {
  const links = LINKS.filter(
    (link) => link.href !== "#related-section" || hasRelated,
  );
  const [active, setActive] = useState<string>(links[0]?.href ?? "");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const targets = links
      .map((link) => document.querySelector(link.href))
      .filter((node): node is Element => node instanceof Element);
    if (!targets.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(`#${visible.target.id}`);
      },
      { rootMargin: "-40% 0px -55% 0px", threshold: [0, 0.4, 1] },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [links]);

  return (
    <nav className="detail-rail-nav" aria-label="On this page">
      {links.map((link, index) => (
        <a
          key={link.href}
          href={link.href}
          className={active === link.href ? "is-active" : ""}
          style={{ animationDelay: `${index * 50}ms` }}
        >
          {link.label}
        </a>
      ))}
    </nav>
  );
}
