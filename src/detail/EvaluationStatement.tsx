import { useEffect, useRef, useState } from "react";

const lines = ["Less scrolling.", "More watching."];

export function EvaluationStatement() {
  const section = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = section.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -20%", threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <section
      className={`evaluation-statement${visible ? " is-visible" : ""}`}
      ref={section}
      aria-label="AniWorth scoring promise"
    >
      <p>
        {lines.map((line, index) => (
          <span className="statement-line" key={line}>
            {line.split(" ").map((word, position) => (
              <span
                key={word}
                style={{ transitionDelay: `${(index * 2 + position) * 100}ms` }}
              >
                {word}{" "}
              </span>
            ))}
          </span>
        ))}
      </p>
    </section>
  );
}
