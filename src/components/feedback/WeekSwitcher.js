"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import { formatDay } from "@/lib/feedbackFormat";

const sameId = (a, b) => String(a) === String(b);

const ARROW =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-paper/30 text-paper transition-colors hover:border-gold-light hover:text-gold-light disabled:pointer-events-none disabled:opacity-30";

function WeekMenu({ weeks, selectedId, currentId, onPick, onClose }) {
  const listRef = useRef(null);
  const [active, setActive] = useState(() => Math.max(0, weeks.findIndex((w) => sameId(w.id, selectedId))));

  useEffect(() => {
    listRef.current?.focus();
  }, []);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onKeyDown = (event) => {
    const moves = { ArrowDown: 1, ArrowUp: -1 };
    if (event.key in moves) {
      event.preventDefault();
      setActive((i) => Math.min(weeks.length - 1, Math.max(0, i + moves[event.key])));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setActive(event.key === "Home" ? 0 : weeks.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onPick(weeks[active].id);
    } else if (event.key === "Escape" || event.key === "Tab") {
      onClose();
    }
  };

  return (
    <ul
      ref={listRef}
      role="listbox"
      tabIndex={-1}
      aria-label="Weeks"
      aria-activedescendant={`week-option-${weeks[active]?.id}`}
      onKeyDown={onKeyDown}
      style={{ outline: "none" }}
      className="absolute left-0 right-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-3xl border border-line bg-paper p-1.5 text-ink shadow-xl sm:left-1/2 sm:right-auto sm:w-72 sm:-translate-x-1/2"
    >
      {weeks.map((w, i) => {
        const selected = sameId(w.id, selectedId);
        const current = sameId(w.id, currentId);
        return (
          <li
            key={w.id}
            id={`week-option-${w.id}`}
            data-index={i}
            role="option"
            aria-selected={selected}
            onClick={() => onPick(w.id)}
            onMouseEnter={() => setActive(i)}
            className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 ${i === active ? "bg-mist" : ""}`}
          >
            <span className="min-w-0 flex-1">
              <span className={`block truncate text-sm ${selected ? "font-semibold text-navy" : "text-ink"}`}>{w.label}</span>
              <span className="block text-xs text-muted">
                {w.closed ? "Closed" : "Due"} {formatDay(w.deadline)}
              </span>
            </span>
            {current && <span className="shrink-0 rounded-full bg-gold-soft px-2 py-0.5 text-xs font-semibold text-gold-deep">This week</span>}
            <CheckIcon className={`h-4 w-4 shrink-0 text-navy ${selected ? "" : "invisible"}`} />
          </li>
        );
      })}
    </ul>
  );
}

export default function WeekSwitcher({ weeks, week, currentId, select }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  if (!week || !weeks.length) return null;
  const index = weeks.findIndex((w) => sameId(w.id, week.id));
  const prev = weeks[index - 1];
  const next = weeks[index + 1];
  const isCurrent = sameId(week.id, currentId);
  const sub = isCurrent ? "This week" : `${week.closed ? "Closed" : "Due"} ${formatDay(week.deadline)}`;

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };
  const pick = (id) => {
    select(id);
    close();
  };

  return (
    <div ref={rootRef} className="relative flex w-full items-center gap-2 sm:w-auto" role="group" aria-label="Choose a week">
      <button type="button" className={ARROW} onClick={() => prev && select(prev.id)} disabled={!prev} aria-label={prev ? `Previous week, ${prev.label}` : "Previous week"}>
        <ChevronLeftIcon className="h-5 w-5" />
      </button>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-full bg-paper/10 px-4 py-1.5 text-left ring-1 ring-paper/25 transition hover:bg-paper/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-bright sm:w-52 sm:flex-none"
      >
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-display text-sm uppercase tracking-[0.12em] text-paper">{week.label}</span>
          <span className={`block text-xs font-semibold ${isCurrent ? "text-gold-light" : "text-paper/85"}`}>{sub}</span>
        </span>
        <ChevronDownIcon className={`h-4 w-4 shrink-0 text-paper/85 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <button type="button" className={ARROW} onClick={() => next && select(next.id)} disabled={!next} aria-label={next ? `Next week, ${next.label}` : "Next week"}>
        <ChevronRightIcon className="h-5 w-5" />
      </button>
      {open && <WeekMenu weeks={weeks} selectedId={week.id} currentId={currentId} onPick={pick} onClose={close} />}
    </div>
  );
}
