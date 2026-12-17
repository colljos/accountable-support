import { useEffect, useRef, useState, type FormEvent } from "react";
import { createTicket, type Meta, type Priority, type Ticket } from "../api";

interface Props {
  meta: Meta;
  onClose: () => void;
  onCreated: (ticket: Ticket) => void;
}

export default function NewTicketDialog({ meta, onClose, onCreated }: Props) {
  const [organizationId, setOrganizationId] = useState("");
  const [contactId, setContactId] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("Normal");
  const [assigneeId, setAssigneeId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const firstField = useRef<HTMLSelectElement>(null);

  const organization = meta.organizations.find((o) => String(o.id) === organizationId);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    firstField.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function chooseOrganization(id: string) {
    setOrganizationId(id);
    const org = meta.organizations.find((o) => String(o.id) === id);
    // The main contact comes first, so it is the usual choice.
    setContactId(org ? String(org.contacts[0].id) : "");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!contactId) return setError("Choose the customer who raised the ticket.");
    if (!subject.trim()) return setError("Add a subject.");
    if (!description.trim()) return setError("Add what the customer wrote.");
    setSaving(true);
    setError(null);
    try {
      const ticket = await createTicket({
        subject,
        description,
        contact_id: Number(contactId),
        priority,
        assignee_id: assigneeId ? Number(assigneeId) : null,
      });
      onCreated(ticket);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="new-ticket-title" onSubmit={submit} noValidate>
        <h2 id="new-ticket-title">New ticket</h2>
        <p className="muted">Add a ticket on behalf of a customer who emailed or phoned.</p>

        <div className="form-row">
          <label className="field">
            <span>Organization</span>
            <select
            aria-label="Organization" ref={firstField} value={organizationId} onChange={(e) => chooseOrganization(e.target.value)}>
              <option value="">Choose an organization</option>
              {meta.organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Customer</span>
            <select
            aria-label="Customer" value={contactId} onChange={(e) => setContactId(e.target.value)} disabled={!organization}>
              <option value="">{organization ? "Choose a customer" : "Choose an organization first"}</option>
              {organization?.contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}, {c.job_title}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="field">
          <span>Subject</span>
          <input
            aria-label="Subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
        </label>

        <label className="field">
          <span>What the customer wrote</span>
          <textarea
            aria-label="What the customer wrote" rows={5} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>

        <div className="form-row">
          <label className="field">
            <span>Priority</span>
            <select
            aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {meta.priorities.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Assignee</span>
            <select
            aria-label="Assignee" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">Unassigned</option>
              {meta.agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        </div>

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
            {saving ? "Adding" : "Add ticket"}
          </button>
        </div>
      </form>
    </div>
  );
}
