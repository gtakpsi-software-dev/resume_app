import { formatDay } from "@/lib/feedbackFormat";

function List({ title, items }) {
  if (!items?.length) return null;
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-muted">{title}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export default function Summaries({ summaries = [], weeks = [] }) {
  const labelFor = (weekId) => weeks.find((w) => String(w.id) === String(weekId))?.label || "Week";
  if (!summaries.length) {
    return (
      <p className="rounded-[30px] border border-dashed border-line bg-paper px-6 py-8 text-center text-sm text-muted">
        Summaries appear here once a week has at least 3 1:1s with notes.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {[...summaries]
        .sort((a, b) => new Date(b.generatedAt) - new Date(a.generatedAt))
        .map((summary) => (
          <article key={`${summary.weekId}-${summary.generatedAt}`} className="space-y-4 rounded-[30px] border border-line bg-paper p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-sm uppercase tracking-[0.15em] text-ink">{labelFor(summary.weekId)}</h3>
              <span className="text-xs text-muted">{formatDay(summary.generatedAt)}</span>
            </div>
            {summary.overall && <p className="text-ink">{summary.overall}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <List title="Strengths" items={summary.strengths} />
              <List title="Work on" items={summary.improve} />
            </div>
          </article>
        ))}
    </div>
  );
}
