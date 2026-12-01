function List({ title, items, tone }) {
  if (!items?.length) return null;
  return (
    <div>
      <p className={`font-display text-xs uppercase tracking-[0.2em] ${tone}`}>{title}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export default function SummaryCard({ summary }) {
  if (!summary) {
    return (
      <p className="rounded-[30px] border border-dashed border-line bg-paper px-6 py-8 text-center text-sm text-muted">
        No summary for this week. Summaries are written once a week has at least 3 1:1s with notes.
      </p>
    );
  }
  return (
    <article className="space-y-4 rounded-[30px] border border-line bg-paper p-6">
      <h3 className="font-display text-xs uppercase tracking-[0.2em] text-muted">What brothers said</h3>
      {summary.overall && <p className="text-ink">{summary.overall}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <List title="Strengths" items={summary.strengths} tone="text-success" />
        <List title="Work on" items={summary.improve} tone="text-gold-deep" />
      </div>
    </article>
  );
}
