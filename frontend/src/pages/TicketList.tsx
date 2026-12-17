import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  getMeta,
  getTickets,
  type Meta,
  type SortKey,
  type Ticket,
  type TicketFilters,
} from "../api";
import { PriorityBadge, StatusBadge } from "../components/Badges";
import RatingStars from "../components/RatingStars";
import NewTicketDialog from "../components/NewTicketDialog";
import { SlaSummary } from "../components/Sla";
import { fullDate, ticketNumber, timeAgo } from "../format";

const SORT_KEYS: SortKey[] = ["number", "subject", "customer", "priority", "status", "assignee", "created", "rating"];

const columns: { key: SortKey; label: string }[] = [
  { key: "number", label: "No." },
  { key: "subject", label: "Subject" },
  { key: "customer", label: "Customer" },
  { key: "priority", label: "Priority" },
  { key: "status", label: "Status" },
  { key: "assignee", label: "Assignee" },
  { key: "created", label: "Created" },
  { key: "rating", label: "Rating" },
];

function readFilters(params: URLSearchParams): TicketFilters {
  const sort = params.get("sort") as SortKey | null;
  return {
    q: params.get("q") ?? "",
    status: params.get("status") ?? "",
    priority: params.get("priority") ?? "",
    organization: params.get("organization") ?? "",
    assignee: params.get("assignee") ?? "",
    sla: params.get("sla") ?? "",
    sort: sort && SORT_KEYS.includes(sort) ? sort : "created",
    direction: params.get("direction") === "asc" ? "asc" : "desc",
  };
}

export default function TicketList() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readFilters(params), [params]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState(filters.q);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const update = useCallback(
    (changes: Partial<TicketFilters>) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(changes)) {
            if (value === "" || value === undefined) next.delete(key);
            else next.set(key, String(value));
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  useEffect(() => {
    getMeta().then(setMeta).catch((e: Error) => setError(e.message));
  }, []);

  // Wait for a pause in typing before searching.
  useEffect(() => {
    if (search === filters.q) return;
    const timer = setTimeout(() => update({ q: search }), 250);
    return () => clearTimeout(timer);
  }, [search, filters.q, update]);

  const [reloadCount, setReloadCount] = useState(0);
  useEffect(() => {
    let current = true;
    getTickets(filters)
      .then((data) => {
        if (!current) return;
        setTickets(data.tickets);
        setError(null);
      })
      .catch((e: Error) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [filters, reloadCount]);

  function sortBy(key: SortKey) {
    if (filters.sort === key) update({ direction: filters.direction === "asc" ? "desc" : "asc" });
    else update({ sort: key, direction: key === "created" || key === "priority" || key === "rating" ? "desc" : "asc" });
  }

  const hasFilters = Boolean(
    filters.q || filters.status || filters.priority || filters.organization || filters.assignee || filters.sla,
  );

  function clearFilters() {
    setSearch("");
    update({ q: "", status: "", priority: "", organization: "", assignee: "", sla: "" });
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Tickets</h1>
          <p className="muted" aria-live="polite">
            {tickets ? `${tickets.length} ${tickets.length === 1 ? "ticket" : "tickets"}` : "Loading"}
          </p>
        </div>
        <button className="button button-primary" onClick={() => setDialogOpen(true)}>
          New ticket
        </button>
      </header>

      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}

      <section className="panel filters" aria-label="Filters">
        <label className="field field-search">
          <span>Search</span>
          <input
            aria-label="Search"
            type="search"
            placeholder="Subject, customer or organization"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Status</span>
          <select
            aria-label="Status" value={filters.status} onChange={(e) => update({ status: e.target.value })}>
            <option value="">All statuses</option>
            {meta?.statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Priority</span>
          <select
            aria-label="Priority" value={filters.priority} onChange={(e) => update({ priority: e.target.value })}>
            <option value="">All priorities</option>
            {meta?.priorities.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Organization</span>
          <select
            aria-label="Organization" value={filters.organization} onChange={(e) => update({ organization: e.target.value })}>
            <option value="">All organizations</option>
            {meta?.organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Assignee</span>
          <select
            aria-label="Assignee" value={filters.assignee} onChange={(e) => update({ assignee: e.target.value })}>
            <option value="">Everyone</option>
            <option value="unassigned">Unassigned</option>
            {meta?.agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>SLA</span>
          <select aria-label="SLA" value={filters.sla} onChange={(e) => update({ sla: e.target.value })}>
            <option value="">All tickets</option>
            <option value="breached">Breached</option>
            <option value="due_soon">Due soon</option>
          </select>
        </label>
        {hasFilters && (
          <button className="button button-quiet" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </section>

      <section className="panel table-panel">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <table>
          <thead>
            <tr>
              {columns.map((column) => {
                const active = filters.sort === column.key;
                return (
                  <th
                    key={column.key}
                    aria-sort={active ? (filters.direction === "asc" ? "ascending" : "descending") : "none"}
                  >
                    <button className="sort-button" onClick={() => sortBy(column.key)}>
                      {column.label}
                      <span className="sort-mark" aria-hidden="true">
                        {active ? (filters.direction === "asc" ? "▲" : "▼") : ""}
                      </span>
                    </button>
                  </th>
                );
              })}
              <th>SLA</th>
            </tr>
          </thead>
          <tbody>
            {tickets?.map((ticket) => (
              <tr key={ticket.id} data-testid="ticket-row">
                <td className="mono">
                  <Link to={`/tickets/${ticket.number}`} className="ticket-link">
                    {ticketNumber(ticket.number)}
                  </Link>
                </td>
                <td className="subject">
                  <Link to={`/tickets/${ticket.number}`} className="ticket-link">
                    {ticket.subject}
                  </Link>
                </td>
                <td>
                  <div>{ticket.customer.name}</div>
                  <div className="muted small">{ticket.organization.name}</div>
                </td>
                <td>
                  <PriorityBadge priority={ticket.priority} />
                </td>
                <td>
                  <StatusBadge status={ticket.status} />
                </td>
                <td>{ticket.assignee?.name ?? <span className="muted">Unassigned</span>}</td>
                <td title={fullDate(ticket.created_at)}>{timeAgo(ticket.created_at)}</td>
                <td>
                  <RatingStars rating={ticket.rating} />
                </td>
                <td>
                  <SlaSummary sla={ticket.sla} compact />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {tickets && tickets.length === 0 && (
          <div className="empty">
            <p>No tickets match.</p>
            {hasFilters && (
              <button className="button button-quiet" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        )}
      </section>

      {dialogOpen && meta && (
        <NewTicketDialog
          meta={meta}
          onClose={() => setDialogOpen(false)}
          onCreated={(ticket) => {
            setDialogOpen(false);
            setNotice(`Ticket ${ticketNumber(ticket.number)} added.`);
            setReloadCount((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
