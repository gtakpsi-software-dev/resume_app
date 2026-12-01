"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SECTIONS } from "@/lib/feedbackRubric";
import { formatDay } from "@/lib/feedbackFormat";
import Avatar from "@/components/ui/Avatar";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import AdjustModal from "./AdjustModal";
import { statusOf, totalOf } from "./progressBits";
import ScorePill from "./score/ScorePill";
import WeekPicker from "./WeekPicker";

function Cell({ cell, onClick, label }) {
  if (!cell) return <span className="text-xs text-muted">—</span>;
  const status = statusOf(cell.status);
  const pending = totalOf(cell.pending);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`mx-auto flex w-[5.5rem] flex-col items-center rounded-2xl px-2 py-1.5 text-xs transition hover:ring-2 hover:ring-navy/25 ${status.className}`}
    >
      <span className="font-display text-sm">
        {totalOf(cell.counted)}/{totalOf(cell.required)}
      </span>
      <span className="w-full truncate text-[0.65rem] opacity-80">
        {cell.adjusted && cell.status !== "excused" ? `Adjusted · ${status.label.toLowerCase()}` : status.label}
        {pending > 0 && ` · ${pending}?`}
      </span>
    </button>
  );
}

function Latest({ latest }) {
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1" title={latest ? `Feedback from ${latest.label}` : "No final feedback yet"}>
      {SECTIONS.map((s) => (
        <ScorePill key={s.key} letter={s.label[0]} label={`${s.label}${latest ? `, ${latest.label}` : ""}`} value={latest?.[s.key] ?? null} />
      ))}
    </span>
  );
}

function Brothers({ brothers }) {
  if (!brothers?.length) return null;
  return (
    <section>
      <h2 className="mb-3 px-1 font-display text-sm uppercase tracking-[0.18em] text-ink">Brothers logging 1:1s</h2>
      <ul className="flex flex-wrap gap-2">
        {brothers.map((b) => (
          <li key={b.id} className="rounded-full border border-line bg-paper px-3 py-1 text-xs text-ink-soft">
            {b.name} <span className="text-muted">· {b.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}


function PhoneOverview({ weeks, pledges, currentId, onAdjust }) {
  const [weekId, setWeekId] = useState(currentId || weeks[weeks.length - 1]?.id);
  const week = weeks.find((w) => String(w.id) === String(weekId)) || weeks[0];
  return (
    <div className="space-y-4 md:hidden">
      <WeekPicker weeks={weeks} selectedId={week.id} currentId={currentId} onSelect={setWeekId} />
      <ul className="divide-y divide-line overflow-hidden rounded-[24px] border border-line bg-paper">
        {pledges.map((p) => {
          const cell = p.weeks?.[week.id];
          const status = statusOf(cell?.status);
          const pending = totalOf(cell?.pending);
          return (
            <li key={p.id} className="flex items-center gap-3 px-4 py-2">
              <Link href={`/pledge-ed/pledges/${p.id}`} className="flex min-h-14 min-w-0 flex-1 items-center gap-3">
                <Avatar name={p.name} photoUrl={p.photoUrl} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] text-ink">{p.name}</span>
                  <Latest latest={p.latest} />
                </span>
              </Link>
              {cell ? (
                <button
                  type="button"
                  onClick={() => onAdjust({ pledge: p, week, cell })}
                  aria-label={`${p.name}, ${week.label}: ${totalOf(cell.counted)} of ${totalOf(cell.required)}, ${status.label}. Adjust requirement`}
                  className={`flex min-h-12 w-[5.25rem] shrink-0 flex-col items-center justify-center rounded-2xl px-2 text-xs ${status.className}`}
                >
                  <span className="font-display text-sm">
                    {totalOf(cell.counted)}/{totalOf(cell.required)}
                  </span>
                  <span className="w-full truncate text-center text-[0.65rem] opacity-80">
                    {status.label}
                    {pending > 0 && ` · ${pending}?`}
                  </span>
                </button>
              ) : (
                <span className="w-[5.25rem] text-center text-xs text-muted">—</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function OverviewTab({ data, onChanged, goToPlan }) {
  const [target, setTarget] = useState(null);
  const scroller = useRef(null);
  const weeks = data?.weeks || [];
  const currentId = data?.currentWeekId ? String(data.currentWeekId) : null;

  useEffect(() => {
    const box = scroller.current;
    const column = box?.querySelector("[data-current]");
    if (box && column) box.scrollLeft = Math.max(0, column.offsetLeft - box.clientWidth / 2 + column.offsetWidth / 2);
  }, [currentId, weeks.length]);
  const pledges = data?.pledges || [];

  if (!data?.term) {
    return (
      <EmptyState
        title="No semester plan yet"
        description="Set up this semester's weeks and quotas first. Brothers can't log 1:1s until a week is open."
        action={<Button onClick={goToPlan}>Set up the plan</Button>}
      />
    );
  }
  if (!weeks.length) {
    return <EmptyState title="No weeks yet" description="Add this semester's weeks on the Plan tab." action={<Button onClick={goToPlan}>Add weeks</Button>} />;
  }
  if (!pledges.length) {
    return <EmptyState title="No active pledges" description="Pledges show up here once an admin adds them on the People page." />;
  }

  return (
    <div className="space-y-8 sm:space-y-10">
      <PhoneOverview weeks={weeks} pledges={pledges} currentId={currentId} onAdjust={setTarget} />
      <div ref={scroller} className="hidden overflow-x-auto rounded-[30px] border border-line bg-paper md:block">
        <table className="w-full table-fixed border-collapse text-sm" style={{ minWidth: `${15 + weeks.length * 7}rem` }}>
          <colgroup>
            <col className="w-36 sm:w-60" />
            {weeks.map((w) => (
              <col key={w.id} className="w-28" />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b border-line bg-mist text-xs uppercase tracking-[0.12em] text-muted">
              <th scope="col" className="sticky left-0 z-10 bg-mist px-3 py-3 text-left align-bottom font-normal sm:px-5">Pledge</th>
              {weeks.map((w) => (
                <th
                  key={w.id}
                  scope="col"
                  data-current={String(w.id) === currentId ? "" : undefined}
                  className={`px-2 py-3 text-center align-bottom font-normal ${String(w.id) === currentId ? "bg-gold-soft/60 text-ink" : ""}`}
                >
                  {String(w.id) === currentId && (
                    <span className="mb-1 block text-[0.6rem] tracking-[0.2em] text-gold-deep">Now</span>
                  )}
                  <span className="block truncate text-ink-soft">{w.label}</span>
                  <span className="block normal-case tracking-normal">{formatDay(w.deadline)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {pledges.map((p) => (
              <tr key={p.id}>
                <th scope="row" className="sticky left-0 z-10 bg-paper px-3 py-3 text-left font-normal sm:px-5 shadow-[1px_0_0_var(--color-line,#e4e4e0)]">
                  <Link href={`/pledge-ed/pledges/${p.id}`} className="flex min-w-0 items-center gap-2 hover:underline sm:gap-3">
                    <span className="hidden sm:block"><Avatar name={p.name} photoUrl={p.photoUrl} size="sm" /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-ink">{p.name}</span>
                      <Latest latest={p.latest} />
                    </span>
                  </Link>
                </th>
                {weeks.map((w) => (
                  <td key={w.id} className={`px-2 py-3 text-center align-middle ${String(w.id) === currentId ? "bg-gold-soft/40" : ""}`}>
                    <Cell
                      cell={p.weeks?.[w.id]}
                      label={`${p.name}, ${w.label}: adjust requirement`}
                      onClick={() => setTarget({ pledge: p, week: w, cell: p.weeks?.[w.id] })}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-1 text-xs text-muted">
        <span className="md:hidden">Tap a pledge&apos;s chip to lower or excuse that week. </span>Chips show 1:1s counted / required. &ldquo;?&rdquo; is virtual 1:1s waiting for approval.<span className="hidden md:inline"> Tap a cell to lower or excuse that week for one pledge.</span> E, C, D are Email, Content and Delivery feedback averages from the last week that closed with at least 3 networking 1:1s.
      </p>
      <Brothers brothers={data.brothers} />
      <AdjustModal
        target={target}
        onClose={() => setTarget(null)}
        onSaved={(message) => {
          setTarget(null);
          onChanged(message);
        }}
      />
    </div>
  );
}
