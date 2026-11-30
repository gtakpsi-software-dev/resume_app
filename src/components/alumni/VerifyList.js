"use client";

const DAY_MS = 24 * 60 * 60 * 1000;

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const lastChecked = (date) => {
  if (!date) return "Never checked";
  const days = Math.floor((Date.now() - new Date(date).getTime()) / DAY_MS);
  if (days < 1) return "Checked today";
  if (days < 30) return `Checked ${plural(days, "day")} ago`;
  if (days < 365) return `Checked ${plural(Math.floor(days / 30), "month")} ago`;
  return `Checked ${plural(Math.floor(days / 365), "year")} ago`;
};

const work = (a) => [a.position, a.company].filter(Boolean).join(" at ") || "No job on file";

export default function VerifyList({ batch, selected, onSelect, onReleaseAll }) {
  return (
    <div className="overflow-hidden rounded-[30px] border border-line bg-paper">
      <div className="flex items-center justify-between border-b border-line px-5 py-3 text-xs text-muted">
        <span>{batch.length} {batch.length === 1 ? "alum" : "alumni"} to check</span>
        <button type="button" onClick={onReleaseAll} className="hit underline underline-offset-4 hover:text-ink">
          Release all
        </button>
      </div>
      <ul className="divide-y divide-line lg:max-h-[calc(100vh-15rem)] lg:overflow-y-auto">
        {batch.map((a, index) => {
          const active = index === selected;
          return (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-current={active ? "true" : undefined}
                className={`block w-full border-l-2 px-5 py-4 text-left transition-colors ${
                  active ? "border-navy bg-mist" : "border-transparent hover:bg-mist/60"
                }`}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm text-ink">{a.name}</span>
                  {!a.lastVerifiedAt && <span className="shrink-0 rounded-full bg-navy px-2.5 py-0.5 text-[11px] text-paper">New</span>}
                </span>
                <span className="mt-1 block truncate text-xs text-ink-soft">{work(a)}</span>
                <span className="mt-0.5 block text-xs text-muted">{lastChecked(a.lastVerifiedAt)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
