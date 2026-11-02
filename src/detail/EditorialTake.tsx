import type { EditorialTake as EditorialTakeData } from "../shared/evaluation";

export function EditorialTake({ take }: { take: EditorialTakeData }) {
  const count = take.citedReviewIds.length;
  return (
    <aside className="editorial-take" aria-label="AniWorth's take">
      <span className="editorial-take-label">AniWorth's take</span>
      <p className="editorial-take-text">{take.text}</p>
      <span className="editorial-take-meta">
        Editorial opinion · grounded in {count} cited review
        {count === 1 ? "" : "s"}
      </span>
    </aside>
  );
}
