import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getArticles,
  getTicketArticles,
  linkArticle,
  unlinkArticle,
  type ArticleSummary,
} from "../api";

/**
 * The knowledge base section of a ticket: the linked articles, and a search to link another.
 * It only needs the ticket's number, so ticket detail can drop it in anywhere:
 *   <TicketArticles ticketId={ticket.number} />
 */
export default function TicketArticles({ ticketId }: { ticketId: number }) {
  const [linked, setLinked] = useState<ArticleSummary[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ArticleSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getTicketArticles(ticketId)
      .then((d) => setLinked(d.articles))
      .catch((e: Error) => setError(e.message));
  }, [ticketId]);

  useEffect(() => {
    if (!searching) return;
    let current = true;
    const timer = setTimeout(() => {
      getArticles(query, "")
        .then((d) => current && setResults(d.articles))
        .catch((e: Error) => current && setError(e.message));
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [searching, query]);

  async function change(action: Promise<{ articles: ArticleSummary[] }>) {
    try {
      setLinked((await action).articles);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const linkedIds = new Set(linked?.map((a) => a.id));

  return (
    <section className="panel ticket-articles" aria-label="Knowledge base articles">
      <div className="section-head">
        <h2>Knowledge base</h2>
        <button className="button button-quiet" onClick={() => setSearching((s) => !s)}>
          {searching ? "Done" : "Link an article"}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {linked && linked.length === 0 && <p className="muted">No articles linked yet.</p>}
      <ul className="linked-list">
        {linked?.map((a) => (
          <li key={a.id} data-testid="ticket-article">
            <Link to={`/knowledge/${a.id}`}>{a.title}</Link>
            <span className="muted small">{a.category}</span>
            <button
              className="button button-quiet"
              aria-label={`Unlink ${a.title}`}
              onClick={() => change(unlinkArticle(ticketId, a.id))}
            >
              Unlink
            </button>
          </li>
        ))}
      </ul>
      {searching && (
        <div className="article-search">
          <label className="field">
            <span>Search articles</span>
            <input
              aria-label="Search articles"
              type="search"
              placeholder="Title or text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </label>
          <ul className="linked-list">
            {results.map((a) => (
              <li key={a.id} data-testid="article-result">
                <span>{a.title}</span>
                <span className="muted small">{a.category}</span>
                {linkedIds.has(a.id) ? (
                  <span className="muted small">Linked</span>
                ) : (
                  <button
                    className="button button-quiet"
                    aria-label={`Link ${a.title}`}
                    onClick={() => change(linkArticle(ticketId, a.id))}
                  >
                    Link
                  </button>
                )}
              </li>
            ))}
          </ul>
          {results.length === 0 && <p className="muted">No articles match.</p>}
        </div>
      )}
    </section>
  );
}
