export type Status = "New" | "Open" | "Waiting on customer" | "Solved";
export type Priority = "Low" | "Normal" | "High" | "Urgent";

export interface Ticket {
  id: number;
  number: number;
  subject: string;
  status: Status;
  priority: Priority;
  created_at: string;
  first_answered_at: string | null;
  solved_at: string | null;
  customer: { id: number; name: string; email: string };
  organization: { id: number; name: string };
  assignee: { id: number; name: string } | null;
  rating: Rating | null;
}

export interface Rating {
  score: number;
  comment: string | null;
  created_at: string;
}

export interface Satisfaction {
  number: number;
  subject: string;
  status: Status;
  solved: boolean;
  solved_at: string | null;
  customer_name: string;
  organization_name: string;
  link: string;
  rating: Rating | null;
}

export interface Contact {
  id: number;
  name: string;
  job_title: string;
  email: string;
}

export interface Organization {
  id: number;
  name: string;
  industry: string;
  contacts: Contact[];
}

export interface Meta {
  statuses: Status[];
  priorities: Priority[];
  agents: { id: number; name: string }[];
  organizations: Organization[];
}

export type SortKey =
  | "number"
  | "subject"
  | "customer"
  | "priority"
  | "status"
  | "assignee"
  | "created"
  | "rating";

export interface TicketFilters {
  q: string;
  status: string;
  priority: string;
  organization: string;
  assignee: string;
  sort: SortKey;
  direction: "asc" | "desc";
}

export interface NewTicketInput {
  subject: string;
  description: string;
  contact_id: number;
  priority: Priority;
  assignee_id: number | null;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    let detail = `Something went wrong (${response.status})`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      /* keep the generic message */
    }
    throw new Error(detail);
  }
  return response.json() as Promise<T>;
}

export function getMeta(): Promise<Meta> {
  return request<Meta>("/api/meta");
}

export function ticketsUrl(filters: TicketFilters): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.status) params.set("status", filters.status);
  if (filters.priority) params.set("priority", filters.priority);
  if (filters.organization) params.set("organization_id", filters.organization);
  if (filters.assignee) params.set("assignee", filters.assignee);
  params.set("sort", filters.sort);
  params.set("direction", filters.direction);
  return `/api/tickets?${params}`;
}

export function getTickets(filters: TicketFilters): Promise<{ tickets: Ticket[]; total: number }> {
  return request(ticketsUrl(filters));
}

export function createTicket(input: NewTicketInput): Promise<Ticket> {
  return request<Ticket>("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function getSatisfaction(number: number): Promise<Satisfaction> {
  return request<Satisfaction>(`/api/satisfaction/${number}`);
}

export function submitRating(number: number, score: number, comment: string): Promise<Satisfaction> {
  return request<Satisfaction>(`/api/satisfaction/${number}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ score, comment }),
  });
}
