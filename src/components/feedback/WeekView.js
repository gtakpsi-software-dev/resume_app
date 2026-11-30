import { formatDeadline } from "@/lib/feedbackFormat";
import BrothersMet from "./BrothersMet";
import SectionScores from "./SectionScores";
import SummaryCard from "./SummaryCard";
import WeekProgress from "./WeekProgress";

const kindOf = (week, currentId) => {
  if (week.closed) return "past";
  return String(week.id) === String(currentId) ? "current" : "future";
};

function Heading({ children }) {
  return <h2 className="mb-4 px-1 font-display text-sm uppercase tracking-[0.18em] text-ink">{children}</h2>;
}

export default function WeekView({ data, week, lens = "pledge" }) {
  const currentId = data?.currentWeekId;
  const metTitle = lens === "pledge" ? "Brothers you met" : "Brothers who met them";

  if (!week) return <p className="text-sm text-muted">No 1:1 weeks are set up yet.</p>;
  const kind = kindOf(week, currentId);
  const carryOver = Boolean(data?.term?.carryOver);

  return (
    <div className="space-y-8">
      {kind === "past" && (
        <>
          <section>
            <Heading>{week.label} feedback</Heading>
            <SectionScores scores={week.scores} trend={data?.trend} selectedWeekId={week.id} />
          </section>
          <SummaryCard summary={week.summary} />
          <div className="grid gap-4 lg:grid-cols-2">
            <WeekProgress week={week} carryOver={carryOver} />
            <BrothersMet brothers={week.brothersMet} title={metTitle} />
          </div>
        </>
      )}
      {kind === "current" && (
        <>
          <WeekProgress week={week} carryOver={carryOver} />
          <BrothersMet brothers={week.brothersMet} title={`${metTitle} this week`} />
          <p className="rounded-2xl bg-gold-soft px-5 py-4 text-sm text-ink-soft">
            Feedback for {week.label} shows up after the deadline ({formatDeadline(week.deadline)}), once brothers can no longer edit their notes.
          </p>
        </>
      )}
      {kind === "future" && (
        <>
          <WeekProgress week={week} carryOver={carryOver} />
          <p className="px-1 text-sm text-muted">Nothing to show yet. 1:1s count toward {week.label} once the week before it closes.</p>
        </>
      )}
    </div>
  );
}
