import { useEffect, useState } from "react";
import { getSatisfaction, type Satisfaction } from "../api";
import { fullDate } from "../format";
import RatingStars from "./RatingStars";

/**
 * The customer's rating and the link to the satisfaction page, for a solved ticket.
 * Standalone: the ticket page only needs to render <SatisfactionPanel number={ticket.number} />.
 * Renders nothing for a ticket that is not solved.
 */
export default function SatisfactionPanel({ number }: { number: number }) {
  const [data, setData] = useState<Satisfaction | null>(null);

  useEffect(() => {
    let current = true;
    getSatisfaction(number)
      .then((d) => current && setData(d))
      .catch(() => current && setData(null));
    return () => {
      current = false;
    };
  }, [number]);

  if (!data || !data.solved) return null;
  return (
    <section className="panel satisfaction-panel" aria-label="Customer satisfaction">
      <h2>Customer satisfaction</h2>
      {data.rating ? (
        <>
          <p>
            <RatingStars rating={data.rating} /> <span className="mono">{data.rating.score}/5</span>
          </p>
          {data.rating.comment && <blockquote className="quote">{data.rating.comment}</blockquote>}
          <p className="muted small">Rated {fullDate(data.rating.created_at)}</p>
        </>
      ) : (
        <>
          <p className="muted">The customer has not rated this answer yet.</p>
          <p>
            Satisfaction page: <a href={data.link}>{window.location.origin + data.link}</a>
          </p>
        </>
      )}
    </section>
  );
}
