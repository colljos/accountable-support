import type { Rating } from "../api";

/** A rating as five stars, with the comment as a tooltip. Shows a dash when there is none. */
export default function RatingStars({ rating }: { rating: Rating | null }) {
  if (!rating) return <span className="muted">-</span>;
  return (
    <span className="stars" title={rating.comment ?? undefined} aria-label={`Rated ${rating.score} out of 5`}>
      <span aria-hidden="true">
        {"★".repeat(rating.score)}
        <span className="stars-off">{"★".repeat(5 - rating.score)}</span>
      </span>
    </span>
  );
}
