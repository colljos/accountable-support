import { useEffect, useRef, useState, type FormEvent } from "react";
import { createArticle, updateArticle, type Article, type ArticleInput } from "../api";

interface Props {
  categories: string[];
  article?: Article;
  onClose: () => void;
  onSaved: (article: Article) => void;
}

export default function ArticleDialog({ categories, article, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(article?.title ?? "");
  const [category, setCategory] = useState(article?.category ?? categories[0] ?? "General");
  const [body, setBody] = useState(article?.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    firstField.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return setError("Add a title.");
    if (!category.trim()) return setError("Choose a category.");
    if (!body.trim()) return setError("Write the article.");
    setSaving(true);
    setError(null);
    const input: ArticleInput = { title, category, body };
    try {
      onSaved(article ? await updateArticle(article.id, input) : await createArticle(input));
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dialog" role="dialog" aria-modal="true" aria-label={article ? "Edit article" : "New article"} onSubmit={submit}>
        <h2>{article ? "Edit article" : "New article"}</h2>
        <label className="field">
          <span>Title</span>
          <input ref={firstField} aria-label="Title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="field">
          <span>Category</span>
          <input
            aria-label="Category"
            list="article-categories"
            value={category}
            maxLength={60}
            onChange={(e) => setCategory(e.target.value)}
          />
          <datalist id="article-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span>Article</span>
          <textarea aria-label="Article" rows={10} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="button button-quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? "Saving" : article ? "Save changes" : "Add article"}
          </button>
        </div>
      </form>
    </div>
  );
}
