import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getArticle, getArticles, type Article } from "../api";
import ArticleDialog from "../components/ArticleDialog";
import { PriorityBadge, StatusBadge } from "../components/Badges";
import { fullDate, ticketNumber } from "../format";

export default function ArticlePage() {
  const { id } = useParams();
  const [article, setArticle] = useState<Article | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setArticle(null);
    getArticle(id!).then(setArticle).catch((e: Error) => setError(e.message));
    getArticles("", "").then((d) => setCategories(d.categories)).catch(() => undefined);
  }, [id]);

  if (error)
    return (
      <div className="page">
        <p className="error" role="alert">
          {error}
        </p>
        <Link to="/knowledge">Back to the knowledge base</Link>
      </div>
    );
  if (!article) return <div className="page muted">Loading</div>;

  return (
    <div className="page">
      <Link to="/knowledge" className="back-link">
        Knowledge base
      </Link>
      <header className="page-header">
        <div>
          <span className="badge badge-category">{article.category}</span>
          <h1>{article.title}</h1>
          <p className="muted small" title={fullDate(article.updated_at)}>
            Last edited {fullDate(article.updated_at)}
          </p>
        </div>
        <button className="button button-primary" onClick={() => setEditing(true)}>
          Edit
        </button>
      </header>

      <section className="panel article-body" aria-label="Article">
        {article.body}
      </section>

      <section className="panel" aria-label="Linked tickets">
        <h2>Linked tickets</h2>
        {article.tickets.length === 0 ? (
          <p className="muted">No tickets are linked to this article yet.</p>
        ) : (
          <ul className="linked-list">
            {article.tickets.map((t) => (
              <li key={t.number} data-testid="linked-ticket">
                <span className="mono">{ticketNumber(t.number)}</span>
                <span className="subject">{t.subject}</span>
                <span className="muted small">
                  {t.customer}, {t.organization}
                </span>
                <PriorityBadge priority={t.priority} />
                <StatusBadge status={t.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing && (
        <ArticleDialog
          article={article}
          categories={categories}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            setArticle(saved);
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}
