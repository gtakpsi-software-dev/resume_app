import { formatDeadline } from "@/lib/feedbackFormat";
import { statusOf, typeRows } from "./progressBits";

function TypeRow({ row, carryOver }) {
  const met = row.counted >= row.required;
  const extra = carryOver ? row.counted - row.required : 0;
  const notes = [
    row.carryIn > 0 && `${row.carryIn} carried in from last week`,
    row.pending > 0 && `${row.pending} virtual awaiting approval`,
    extra > 0 && `${extra} extra carr${extra === 1 ? "ies" : "y"} to next week`,
  ].filter(Boolean);
  const width = row.required ? Math.min(100, (row.counted / row.required) * 100) : 100;
  return (
    <li className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="text-ink">{row.label}</span>
        <span className={met ? "text-success" : "text-ink-soft"}>
          <span className="font-display text-base">{row.counted}</span> / {row.required}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-mist" aria-hidden="true">
        <div className={`h-full rounded-full ${met ? "bg-success" : "bg-navy"}`} style={{ width: `${width}%` }} />
      </div>
      {notes.length > 0 && <p className="text-xs text-muted">{notes.join(" · ")}</p>}
    </li>
  );
}

export default function WeekProgress({ week, title = "This week", carryOver = false }) {
  if (!week) return null;
  const status = statusOf(week.status);
  const rows = typeRows(week);
  const note = week.adjustmentNote || week.note;
  return (
    <section className="rounded-[30px] border border-line bg-paper p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted">{title}</p>
          <h2 className="mt-1 font-display text-lg uppercase tracking-[0.1em] text-ink">{week.label}</h2>
          <p className="mt-0.5 text-sm text-muted">Due {formatDeadline(week.deadline)}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs ${status.className}`}>{status.label}</span>
      </div>
      {rows.length ? (
        <ul className="mt-6 space-y-5">
          {rows.map((row) => (
            <TypeRow key={row.key} row={row} carryOver={carryOver} />
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-sm text-muted">No 1:1s required this week.</p>
      )}
      {week.adjusted && <p className="mt-4 text-xs text-muted">A pledge ed adjusted this week&apos;s requirement{note ? `: ${note}` : "."}</p>}
    </section>
  );
}
