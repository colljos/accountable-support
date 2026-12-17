import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getArticles, type ArticleSummary } from "../api";
import ArticleDialog from "../components/ArticleDialog";
import { timeAgo } from "../format";

export default function KnowledgeBase() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const navigate = useNavigate();
  const [search, setSearch] = useState(q);
  const [articles, setArticles] = useState<ArticleSummary[] | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const update = useCallback(
    (changes: Record<string, string>) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  useEffect(() => {
    if (search === q) return;
    const timer = setTimeout(() => update({ q: search }), 250);
    return () => clearTimeout(timer);
  }, [search, q, update]);

  useEffect(() => {
    let current = true;
    getArticles(q, category)
      .then((data) => {
        if (!current) return;
        setArticles(data.articles);
        setCategories(data.categories);
        setError(null);
      })
      .catch((e: Error) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [q, category]);

  const hasFilters = useMemo(() => Boolean(q || category), [q, category]);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Knowledge base</h1>
          <p className="muted" aria-live="polite">
            {articles ? `${articles.length} ${articles.length === 1 ? "article" : "articles"}` : "Loading"}
          </p>
        </div>
        <button className="button button-primary" onClick={() => setDialogOpen(true)}>
          New article
        </button>
      </header>

      <section className="panel filters" aria-label="Filters">
        <label className="field field-search">
          <span>Search</span>
          <input
            aria-label="Search"
            type="search"
            placeholder="Title or text of an article"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Category</span>
          <select aria-label="Category" value={category} onChange={(e) => update({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {hasFilters && (
          <button
            className="button button-quiet"
            onClick={() => {
              setSearch("");
              update({ q: "", category: "" });
            }}
          >
            Clear filters
          </button>
        )}
      </section>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="article-grid">
        {articles?.map((article) => (
          <Link key={article.id} to={`/knowledge/${article.id}`} className="panel article-card" data-testid="article-card">
            <span className="badge badge-category">{article.category}</span>
            <h2>{article.title}</h2>
            <p className="muted">{article.snippet}</p>
            <p className="muted small">
              Updated {timeAgo(article.updated_at)} · {article.ticket_count}{" "}
              {article.ticket_count === 1 ? "ticket" : "tickets"}
            </p>
          </Link>
        ))}
      </div>
      {articles && articles.length === 0 && (
        <div className="panel empty">
          <p>No articles match.</p>
        </div>
      )}

      {dialogOpen && (
        <ArticleDialog
          categories={categories}
          onClose={() => setDialogOpen(false)}
          onSaved={(article) => navigate(`/knowledge/${article.id}`)}
        />
      )}
    </div>
  );
}
