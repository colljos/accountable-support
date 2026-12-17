import { useEffect, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getDashboard, type Dashboard as DashboardData } from "../api";
import { formatHours, shortDate } from "../format";

const SEA_GREEN = "#06d6a0";
const MARIGOLD = "#ffc145";
const CORAL = "#f78c6b";
const CERULEAN = "#118ab2";
const RASPBERRY = "#ef476f";
const AXIS = { fontSize: 12, fill: "#55747f" };

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="panel stat">
      <span className="muted small">{label}</span>
      <strong className="mono stat-value">{value}</strong>
      {note && <span className="muted small">{note}</span>}
    </div>
  );
}

function Chart({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="panel chart" aria-label={title}>
      <h2>{title}</h2>
      {note && <p className="muted small">{note}</p>}
      <div className="chart-box">{children}</div>
    </section>
  );
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDashboard()
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <div className="page"><p className="notice" role="alert">{error}</p></div>;
  if (!data) return <div className="page"><p className="muted">Loading the dashboard…</p></div>;

  const { summary } = data;
  const tooltipStyle = { borderRadius: 10, border: "none", boxShadow: "0 2px 12px rgba(7,59,76,0.18)" };
  const weekTick = (w: string) => shortDate(w);
  const weekLabel = (w: unknown) => `Week of ${shortDate(String(w))}`;
  const hasRatings = data.satisfaction_by_week.length > 0;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">How support is going, from every ticket in the database.</p>
        </div>
      </header>

      <div className="stats">
        <Stat label="Tickets" value={String(summary.tickets)} note={`${summary.open} not solved`} />
        <Stat label="Median first reply" value={formatHours(summary.median_first_reply_hours)} />
        <Stat label="Median time to solve" value={formatHours(summary.median_solve_hours)} />
        <Stat label="SLA breaches" value={String(summary.breaches)} note="First reply and solve targets" />
        <Stat
          label="Satisfaction"
          value={summary.satisfaction_average === null ? "No ratings" : `${summary.satisfaction_average} / 5`}
        />
      </div>

      <div className="chart-grid">
        <Chart title="Ticket volume by week" note="Tickets created and tickets solved each week.">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data.volume_by_week} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="#e3eaec" vertical={false} />
              <XAxis dataKey="week" tickFormatter={weekTick} tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip labelFormatter={weekLabel} contentStyle={tooltipStyle} />
              <Legend />
              <Line type="monotone" dataKey="created" name="Created" stroke={CERULEAN} strokeWidth={2} dot={{ r: 4 }} />
              <Line type="monotone" dataKey="solved" name="Solved" stroke={SEA_GREEN} strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </Chart>

        <Chart title="Median response time by priority" note="Hours from creation, for tickets answered and solved.">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data.response_by_priority} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="#e3eaec" vertical={false} />
              <XAxis dataKey="priority" tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} unit=" h" />
              <Tooltip formatter={(v) => formatHours(Number(v))} contentStyle={tooltipStyle} cursor={{ fill: "#f0f4f5" }} />
              <Legend />
              <Bar dataKey="first_reply_hours" name="First reply" fill={SEA_GREEN} radius={[4, 4, 0, 0]} />
              <Bar dataKey="solve_hours" name="Solve" fill={MARIGOLD} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Chart>

        <Chart title="SLA breaches by week" note="Tickets created that week which missed a target.">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data.breaches_by_week} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="#e3eaec" vertical={false} />
              <XAxis dataKey="week" tickFormatter={weekTick} tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip labelFormatter={weekLabel} contentStyle={tooltipStyle} cursor={{ fill: "#f0f4f5" }} />
              <Legend />
              <Bar dataKey="first_reply" name="First reply" fill={CORAL} radius={[4, 4, 0, 0]} />
              <Bar dataKey="solve" name="Solve" fill={RASPBERRY} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Chart>

        <Chart title="Satisfaction over time" note="Average rating from 1 to 5, by week the rating was given.">
          {hasRatings ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={data.satisfaction_by_week} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#e3eaec" vertical={false} />
                <XAxis dataKey="week" tickFormatter={weekTick} tick={AXIS} tickLine={false} axisLine={false} />
                <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={AXIS} tickLine={false} axisLine={false} />
                <Tooltip labelFormatter={weekLabel} contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="average" name="Average rating" stroke={CERULEAN} strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="muted empty">No ratings yet. They appear here once customers rate solved tickets.</p>
          )}
        </Chart>
      </div>
    </div>
  );
}
