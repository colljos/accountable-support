import { useEffect, useState } from "react";
import type { Sla, SlaClock as Clock } from "../api";
import { duration } from "../format";

/** The current time, refreshed every 30 seconds so the clocks keep counting down. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

type View = { state: Clock["state"]; text: string };

/** Works out what to show for one target, counting from the server's due time. */
export function clockView(clock: Clock, now: number): View {
  const end = clock.done_at ? new Date(clock.done_at).getTime() : now;
  const left = Math.round((new Date(clock.due_at).getTime() - end) / 1000);
  const late = left < 0;
  const dueSoon = !clock.done_at && !late && left <= clock.target_seconds * 0.25;
  const state: Clock["state"] = late ? "breached" : clock.done_at ? "met" : dueSoon ? "due_soon" : "on_track";
  if (clock.done_at) {
    return { state, text: late ? `Missed by ${duration(left)}` : "Met" };
  }
  return { state, text: late ? `${duration(left)} late` : `${duration(left)} left` };
}

const stateLabel: Record<Clock["state"], string> = {
  met: "Met",
  on_track: "On track",
  due_soon: "Due soon",
  breached: "Breached",
};

/** One target: its label and the time left. */
export function SlaClock({ label, clock }: { label: string; clock: Clock }) {
  const now = useNow();
  const view = clockView(clock, now);
  return (
    <span className={`sla sla-${view.state}`} data-state={view.state} title={`${label}: ${stateLabel[view.state]}`}>
      <span className="sla-label">{label}</span>
      <span className="sla-time mono">{view.text}</span>
    </span>
  );
}

/**
 * Both targets together. The list uses it compact. The ticket page can use it as it is,
 * with `<SlaSummary sla={ticket.sla} />`.
 */
export function SlaSummary({ sla, compact = false }: { sla: Sla; compact?: boolean }) {
  return (
    <div className={compact ? "sla-summary sla-compact" : "sla-summary"} data-testid="sla-summary">
      <SlaClock label="Reply" clock={sla.reply} />
      <SlaClock label="Solve" clock={sla.solve} />
    </div>
  );
}
