"use client";

const when = (date) => new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" });

const kind = (s) => {
  if (s.match) return { label: "Update", className: "border border-line text-ink-soft" };
  if (s.candidates.length) return { label: "Check match", className: "border border-navy text-ink" };
  return { label: "New", className: "bg-navy text-paper" };
};

export default function QueueList({ submissions, selected, onSelect }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-[30px] border border-line bg-paper lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto">
      {submissions.map((s, index) => {
        const tag = kind(s);
        const active = index === selected;
        return (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onSelect(index)}
              aria-current={active ? "true" : undefined}
              className={`block w-full border-l-2 px-5 py-4 text-left transition-colors ${
                active ? "border-navy bg-mist" : "border-transparent hover:bg-mist/60"
              }`}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="truncate text-sm text-ink">{s.data.firstName} {s.data.lastName}</span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] ${tag.className}`}>{tag.label}</span>
              </span>
              <span className="mt-1 block truncate text-xs text-muted">
                {when(s.createdAt)}
                {s.linkLabel && ` · ${s.linkLabel}`}
              </span>
              {s.message && <span className="mt-1 block truncate text-xs italic text-ink-soft">{s.message}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
