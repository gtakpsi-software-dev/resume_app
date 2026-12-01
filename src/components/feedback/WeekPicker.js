"use client";

import { useEffect, useRef } from "react";
import { formatDay } from "@/lib/feedbackFormat";

const DOT = { met: "bg-success", behind: "bg-danger", open: "bg-gold-bright", excused: "bg-line", upcoming: "bg-line" };

export default function WeekPicker({ weeks, selectedId, currentId, onSelect }) {
  const scroller = useRef(null);

  useEffect(() => {
    const box = scroller.current;
    const chip = box?.querySelector("[aria-pressed='true']");
    if (box && chip) box.scrollLeft = Math.max(0, chip.offsetLeft - box.clientWidth / 2 + chip.offsetWidth / 2);
  }, [selectedId]);

  return (
    <div ref={scroller} className="-mx-5 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="Choose a week">
      <div className="flex gap-2">
        {weeks.map((week) => {
          const selected = String(week.id) === String(selectedId);
          const isCurrent = String(week.id) === String(currentId);
          return (
            <button
              key={week.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(week.id)}
              className={`flex min-w-[6.5rem] shrink-0 flex-col items-start rounded-2xl border px-3 py-2 text-left transition-colors ${
                selected ? "border-navy bg-navy text-paper" : "border-line bg-paper text-ink hover:border-navy"
              }`}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="truncate font-display text-xs uppercase tracking-[0.12em]">{week.label}</span>
                <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[week.status] || "bg-line"}`} aria-hidden="true" />
              </span>
              <span className={`text-[0.7rem] ${selected ? "text-paper/85" : "text-muted"}`}>
                {isCurrent ? <span className={selected ? "text-gold-light" : "text-gold-deep"}>This week</span> : formatDay(week.deadline)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
