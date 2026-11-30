"use client";

import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import { formatDay } from "@/lib/feedbackFormat";

const sameId = (a, b) => String(a) === String(b);

const ARROW =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-paper/30 text-paper transition-colors hover:border-gold-light hover:text-gold-light disabled:pointer-events-none disabled:opacity-30";

export default function WeekSwitcher({ weeks, week, currentId, select }) {
  if (!week || !weeks.length) return null;
  const index = weeks.findIndex((w) => sameId(w.id, week.id));
  const prev = weeks[index - 1];
  const next = weeks[index + 1];
  const isCurrent = sameId(week.id, currentId);
  const sub = isCurrent ? "This week" : `${week.closed ? "Closed" : "Due"} ${formatDay(week.deadline)}`;

  return (
    <div className="flex w-full items-center gap-2 sm:w-auto" role="group" aria-label="Choose a week">
      <button type="button" className={ARROW} onClick={() => prev && select(prev.id)} disabled={!prev} aria-label={prev ? `Previous week, ${prev.label}` : "Previous week"}>
        <ChevronLeftIcon className="h-5 w-5" />
      </button>
      <div className="relative min-w-0 flex-1 rounded-full has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-bright sm:w-52 sm:flex-none">
        <div className="pointer-events-none flex min-h-11 items-center justify-between gap-2 rounded-full bg-paper/10 px-4 py-1.5 ring-1 ring-paper/25">
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-display text-sm uppercase tracking-[0.12em] text-paper">{week.label}</span>
            <span className={`block text-xs font-semibold ${isCurrent ? "text-gold-light" : "text-paper/85"}`}>{sub}</span>
          </span>
          <ChevronDownIcon className="h-4 w-4 shrink-0 text-paper/85" />
        </div>
        <select
          value={String(week.id)}
          onChange={(e) => select(e.target.value)}
          aria-label="Week"
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full text-base opacity-0"
        >
          {weeks.map((w) => (
            <option key={w.id} value={String(w.id)}>
              {w.label} · {formatDay(w.deadline)}
              {sameId(w.id, currentId) ? " (this week)" : ""}
            </option>
          ))}
        </select>
      </div>
      <button type="button" className={ARROW} onClick={() => next && select(next.id)} disabled={!next} aria-label={next ? `Next week, ${next.label}` : "Next week"}>
        <ChevronRightIcon className="h-5 w-5" />
      </button>
    </div>
  );
}
