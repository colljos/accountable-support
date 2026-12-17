export type Status = "New" | "Open" | "Waiting on customer" | "Solved";
export type Priority = "Low" | "Normal" | "High" | "Urgent";

export type SlaState = "met" | "on_track" | "due_soon" | "breached";

export interface SlaClock {
  target_seconds: number;
  due_at: string;
  done_at: string | null;
  seconds_left: number;
  state: SlaState;
}

export interface Sla {
  reply: SlaClock;
  solve: SlaClock;
  state: "ok" | "due_soon" | "breached";
}

export interface Ticket {
  id: number;
  number: number;
  subject: string;
  status: Status;
  priority: Priority;
  created_at: string;
  first_answered_at: string | null;
  solved_at: string | null;
  sla: Sla;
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
  sla: string;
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
  if (filters.sla) params.set("sla", filters.sla);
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

export interface Dashboard {
  summary: {
    tickets: number;
    open: number;
    median_first_reply_hours: number | null;
    median_solve_hours: number | null;
    breaches: number;
    satisfaction_average: number | null;
  };
  volume_by_week: { week: string; created: number; solved: number }[];
  response_by_priority: {
    priority: Priority;
    first_reply_hours: number | null;
    solve_hours: number | null;
  }[];
  breaches_by_week: { week: string; first_reply: number; solve: number }[];
  breaches_by_priority: { priority: Priority; first_reply: number; solve: number }[];
  satisfaction_by_week: { week: string; average: number; count: number }[];
}

export function getDashboard(): Promise<Dashboard> {
  return request<Dashboard>("/api/dashboard");
}

export type TimelineItem =
  | { type: "customer" | "reply" | "note"; id: string; author: string; body: string; created_at: string }
  | {
      type: "change";
      id: string;
      field: "status" | "priority" | "assignee";
      old_value: string | null;
      new_value: string | null;
      actor: string | null;
      created_at: string;
    };

export interface TicketDetail extends Ticket {
  timeline: TimelineItem[];
}

export type MessageKind = "reply" | "note" | "customer";

export interface TicketChanges {
  status?: Status;
  priority?: Priority;
  assignee_id?: number | null;
}

export function getTicket(number: number | string): Promise<TicketDetail> {
  return request<TicketDetail>(`/api/tickets/${number}`);
}

export function addMessage(number: number, kind: MessageKind, body: string): Promise<TicketDetail> {
  return request<TicketDetail>(`/api/tickets/${number}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, body }),
  });
}

export function updateTicket(number: number, changes: TicketChanges): Promise<TicketDetail> {
  return request<TicketDetail>(`/api/tickets/${number}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
}

// Knowledge base

export interface ArticleSummary {
  id: number;
  title: string;
  category: string;
  snippet: string;
  created_at: string;
  updated_at: string;
  ticket_count: number;
}

export interface LinkedTicket {
  number: number;
  subject: string;
  status: Status;
  priority: Priority;
  customer: string;
  organization: string;
}

export interface Article extends ArticleSummary {
  body: string;
  tickets: LinkedTicket[];
}

export interface ArticleInput {
  title: string;
  category: string;
  body: string;
}

export function getArticles(
  q: string,
  category: string,
): Promise<{ articles: ArticleSummary[]; total: number; categories: string[] }> {
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (category) params.set("category", category);
  return request(`/api/articles?${params}`);
}

export function getArticle(id: number | string): Promise<Article> {
  return request<Article>(`/api/articles/${id}`);
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export function createArticle(input: ArticleInput): Promise<Article> {
  return request<Article>("/api/articles", json("POST", input));
}

export function updateArticle(id: number, input: ArticleInput): Promise<Article> {
  return request<Article>(`/api/articles/${id}`, json("PUT", input));
}

export function getTicketArticles(ticketId: number): Promise<{ articles: ArticleSummary[] }> {
  return request(`/api/tickets/${ticketId}/articles`);
}

export function linkArticle(ticketId: number, articleId: number): Promise<{ articles: ArticleSummary[] }> {
  return request(`/api/tickets/${ticketId}/articles`, json("POST", { article_id: articleId }));
}

export function unlinkArticle(ticketId: number, articleId: number): Promise<{ articles: ArticleSummary[] }> {
  return request(`/api/tickets/${ticketId}/articles/${articleId}`, { method: "DELETE" });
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
