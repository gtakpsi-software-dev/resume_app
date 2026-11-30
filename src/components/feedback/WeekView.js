"use client";

import { useState } from "react";
import { formatDeadline } from "@/lib/feedbackFormat";
import BrothersMet from "./BrothersMet";
import SectionScores from "./SectionScores";
import SummaryCard from "./SummaryCard";
import WeekPicker from "./WeekPicker";
import WeekProgress from "./WeekProgress";

const defaultWeek = (weeks, currentId) =>
  weeks.find((w) => String(w.id) === String(currentId)) || [...weeks].reverse().find((w) => w.closed) || weeks[0] || null;

const kindOf = (week, currentId) => {
  if (week.closed) return "past";
  return String(week.id) === String(currentId) ? "current" : "future";
};

function Heading({ children }) {
  return <h2 className="mb-4 px-1 font-display text-sm uppercase tracking-[0.18em] text-ink">{children}</h2>;
}

export default function WeekView({ data, lens = "pledge" }) {
  const weeks = data?.weeks || [];
  const currentId = data?.currentWeekId;
  const [selectedId, setSelectedId] = useState(() => defaultWeek(weeks, currentId)?.id || null);
  const week = weeks.find((w) => String(w.id) === String(selectedId)) || defaultWeek(weeks, currentId);
  const metTitle = lens === "pledge" ? "Brothers you met" : "Brothers who met them";

  if (!week) return <p className="text-sm text-muted">No 1:1 weeks are set up yet.</p>;
  const kind = kindOf(week, currentId);
  const carryOver = Boolean(data?.term?.carryOver);

  return (
    <div className="space-y-8">
      <div className="sticky top-header z-20 -mx-5 border-b border-line bg-mist/95 px-5 py-2.5 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <WeekPicker weeks={weeks} selectedId={week.id} currentId={currentId} onSelect={setSelectedId} />
      </div>
      {kind === "past" && (
        <>
          <section>
            <Heading>{week.label} scores</Heading>
            <SectionScores scores={week.scores} trend={data?.trend} />
          </section>
          <SummaryCard summary={week.summary} />
          <div className="grid gap-4 lg:grid-cols-2">
            <WeekProgress week={week} title="That week" carryOver={carryOver} />
            <BrothersMet brothers={week.brothersMet} title={metTitle} />
          </div>
        </>
      )}
      {kind === "current" && (
        <>
          <WeekProgress week={week} title="This week" carryOver={carryOver} />
          <BrothersMet brothers={week.brothersMet} title={`${metTitle} this week`} />
          <p className="rounded-2xl bg-gold-soft px-5 py-4 text-sm text-ink-soft">
            Scores for {week.label} show up after the deadline ({formatDeadline(week.deadline)}), once brothers can no longer edit their feedback.
          </p>
        </>
      )}
      {kind === "future" && (
        <>
          <WeekProgress week={week} title="Coming up" carryOver={carryOver} />
          <p className="px-1 text-sm text-muted">Nothing to show yet. 1:1s count toward {week.label} once the week before it closes.</p>
        </>
      )}
    </div>
  );
}
