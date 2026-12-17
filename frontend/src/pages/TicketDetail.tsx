import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  addMessage,
  getMeta,
  getTicket,
  updateTicket,
  type MessageKind,
  type Meta,
  type TicketChanges,
  type TicketDetail as Detail,
  type TimelineItem,
} from "../api";
import TicketArticles from "../components/TicketArticles";
import { PriorityBadge, StatusBadge } from "../components/Badges";
import SatisfactionPanel from "../components/SatisfactionPanel";
import { SlaSummary } from "../components/Sla";
import { fullDate, ticketNumber, timeAgo } from "../format";

const composerKinds: { kind: MessageKind; label: string; hint: string; button: string }[] = [
  { kind: "reply", label: "Reply", hint: "Sent to the customer", button: "Send reply" },
  { kind: "note", label: "Internal note", hint: "Only the team sees this", button: "Add note" },
  { kind: "customer", label: "Customer answer", hint: "Record what the customer wrote back", button: "Record answer" },
];

const kindLabel: Record<string, string> = {
  customer: "Customer",
  reply: "Reply to customer",
  note: "Internal note",
};

function Entry({ item }: { item: TimelineItem }) {
  if (item.type === "change") {
    const from = item.old_value ?? "Unassigned";
    const to = item.new_value ?? "Unassigned";
    return (
      <li className="entry entry-change" data-testid="timeline-change">
        <span>
          {item.actor ? `${item.actor} changed ` : "Changed "}
          {item.field} from <strong>{from}</strong> to <strong>{to}</strong>
        </span>
        <time className="muted small" title={fullDate(item.created_at)}>
          {timeAgo(item.created_at)}
        </time>
      </li>
    );
  }
  return (
    <li className={`entry entry-${item.type}`} data-testid={`timeline-${item.type}`}>
      <div className="entry-head">
        <span>
          <strong>{item.author}</strong> <span className="muted small">{kindLabel[item.type]}</span>
        </span>
        <time className="muted small" title={fullDate(item.created_at)}>
          {timeAgo(item.created_at)}
        </time>
      </div>
      <p className="entry-body">{item.body}</p>
    </li>
  );
}

export default function TicketDetail() {
  const { number } = useParams();
  const [ticket, setTicket] = useState<Detail | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<MessageKind>("reply");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    setTicket(null);
    setError(null);
    Promise.all([getTicket(number ?? ""), getMeta()])
      .then(([t, m]) => {
        if (!live) return;
        setTicket(t);
        setMeta(m);
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [number]);

  async function run(action: () => Promise<Detail>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      setTicket(await action());
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ticket || !body.trim()) return;
    if (await run(() => addMessage(ticket.number, kind, body))) setBody("");
  }

  function change(changes: TicketChanges) {
    if (ticket) void run(() => updateTicket(ticket.number, changes));
  }

  if (!ticket) {
    return (
      <div className="page">
        <Link to="/tickets" className="back-link">
          ← All tickets
        </Link>
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : (
          <p className="muted">Loading…</p>
        )}
      </div>
    );
  }

  const active = composerKinds.find((k) => k.kind === kind)!;

  return (
    <div className="page">
      <Link to="/tickets" className="back-link">
        ← All tickets
      </Link>
      <header className="detail-header">
        <div>
          <span className="mono muted">{ticketNumber(ticket.number)}</span>
          <h1>{ticket.subject}</h1>
          <p className="muted">
            {ticket.customer.name}, {ticket.organization.name} · opened{" "}
            <span title={fullDate(ticket.created_at)}>{timeAgo(ticket.created_at)}</span>
          </p>
        </div>
        <div className="detail-badges">
          <PriorityBadge priority={ticket.priority} />
          <StatusBadge status={ticket.status} />
        </div>
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="detail-grid">
        <div className="detail-main">
          <section className="panel">
            <h2>Conversation</h2>
            <ol className="timeline" aria-label="Conversation">
              {ticket.timeline.map((item) => (
                <Entry key={item.id} item={item} />
              ))}
            </ol>
          </section>

          <SatisfactionPanel key={`${ticket.number}-${ticket.status}`} number={ticket.number} />

          <form className="panel composer" onSubmit={submit}>
            <div className="tabs" role="tablist" aria-label="Add to the ticket">
              {composerKinds.map((k) => (
                <button
                  key={k.kind}
                  type="button"
                  role="tab"
                  aria-selected={k.kind === kind}
                  className={`tab ${k.kind === kind ? "tab-active" : ""}`}
                  onClick={() => setKind(k.kind)}
                >
                  {k.label}
                </button>
              ))}
            </div>
            <label className="field">
              <span>
                {active.label} <span className="muted small">{active.hint}</span>
              </span>
              <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
            </label>
            {kind !== "customer" && !ticket.assignee && (
              <p className="muted small">Assign the ticket to someone first. It is written as the assignee.</p>
            )}
            {kind !== "customer" && ticket.assignee && (
              <p className="muted small">Written as {ticket.assignee.name}.</p>
            )}
            <div className="composer-actions">
              <button
                className="button button-primary"
                type="submit"
                disabled={busy || !body.trim() || (kind !== "customer" && !ticket.assignee)}
              >
                {active.button}
              </button>
            </div>
          </form>

          <TicketArticles ticketId={ticket.number} />
        </div>

        <aside className="panel detail-side" aria-label="Ticket details">
          <label className="field">
            <span>Status</span>
            <select
              value={ticket.status}
              disabled={busy}
              onChange={(e) => change({ status: e.target.value as Detail["status"] })}
            >
              {(meta?.statuses ?? [ticket.status]).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Priority</span>
            <select
              value={ticket.priority}
              disabled={busy}
              onChange={(e) => change({ priority: e.target.value as Detail["priority"] })}
            >
              {(meta?.priorities ?? [ticket.priority]).map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Assignee</span>
            <select
              value={ticket.assignee?.id ?? ""}
              disabled={busy}
              onChange={(e) => change({ assignee_id: e.target.value ? Number(e.target.value) : null })}
            >
              <option value="">Unassigned</option>
              {meta?.agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <div className="detail-sla">
            <h2 className="small muted">SLA</h2>
            <SlaSummary sla={ticket.sla} />
          </div>
          <dl className="facts">
            <dt>Customer</dt>
            <dd>
              {ticket.customer.name}
              <div className="muted small">{ticket.customer.email}</div>
            </dd>
            <dt>Organization</dt>
            <dd>{ticket.organization.name}</dd>
            <dt>Created</dt>
            <dd>{fullDate(ticket.created_at)}</dd>
            <dt>First answered</dt>
            <dd>{ticket.first_answered_at ? fullDate(ticket.first_answered_at) : <span className="muted">Not yet</span>}</dd>
            <dt>Solved</dt>
            <dd>{ticket.solved_at ? fullDate(ticket.solved_at) : <span className="muted">Not yet</span>}</dd>
          </dl>
        </aside>
      </div>
    </div>
  );
}
