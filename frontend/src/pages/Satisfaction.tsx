import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getSatisfaction, submitRating, type Satisfaction } from "../api";
import { ticketNumber } from "../format";

const labels = ["Poor", "Fair", "Good", "Very good", "Excellent"];

export default function SatisfactionPage() {
  const number = Number(useParams().number);
  const [data, setData] = useState<Satisfaction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [justRated, setJustRated] = useState(false);

  useEffect(() => {
    getSatisfaction(number)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [number]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!score) {
      setError("Choose a rating from 1 to 5.");
      return;
    }
    setSaving(true);
    try {
      setData(await submitRating(number, score, comment));
      setJustRated(true);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  let body;
  if (!data) {
    body = error ? (
      <p className="error" role="alert">
        {error}
      </p>
    ) : (
      <p className="muted">Loading</p>
    );
  } else if (data.rating) {
    body = (
      <>
        <h1>{justRated ? "Thank you for your feedback" : "You have already rated this answer"}</h1>
        <p className="mono rating-score">{data.rating.score} out of 5</p>
        {data.rating.comment && <blockquote className="quote">{data.rating.comment}</blockquote>}
      </>
    );
  } else if (!data.solved) {
    body = (
      <>
        <h1>This ticket is not solved yet</h1>
        <p className="muted">You can rate our answer once your ticket has been solved.</p>
      </>
    );
  } else {
    body = (
      <form onSubmit={submit}>
        <h1>How did we do?</h1>
        <p className="muted">
          Hello {data.customer_name.split(" ")[0]}. Your ticket {ticketNumber(data.number)}, "{data.subject}", has
          been solved. Please rate the answer you got.
        </p>
        <div role="radiogroup" aria-label="Rating" className="rate-choices">
          {labels.map((label, i) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={score === i + 1}
              aria-label={`${i + 1} - ${label}`}
              className={`rate-choice${score === i + 1 ? " selected" : ""}`}
              onClick={() => setScore(i + 1)}
            >
              <span className="mono rate-number">{i + 1}</span>
              <span className="small">{label}</span>
            </button>
          ))}
        </div>
        <label className="field">
          <span>Comment (optional)</span>
          <textarea
            aria-label="Comment"
            rows={4}
            maxLength={2000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button button-primary" type="submit" disabled={saving}>
          Send rating
        </button>
      </form>
    );
  }

  return (
    <div className="customer-page">
      <div className="brand customer-brand">
        <span className="brand-mark" aria-hidden="true" />
        <span className="brand-name">
          Accountable <span className="brand-product">Support</span>
        </span>
      </div>
      <div className="panel customer-card">{body}</div>
    </div>
  );
}
