import type { Priority, Status } from "../api";

const statusClass: Record<Status, string> = {
  New: "badge-new",
  Open: "badge-open",
  "Waiting on customer": "badge-waiting",
  Solved: "badge-solved",
};

const priorityClass: Record<Priority, string> = {
  Low: "badge-low",
  Normal: "badge-normal",
  High: "badge-high",
  Urgent: "badge-urgent",
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge ${statusClass[status]}`}>{status}</span>;
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <span className={`badge ${priorityClass[priority]}`}>{priority}</span>;
}
