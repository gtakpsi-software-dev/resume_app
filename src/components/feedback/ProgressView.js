import { formatDeadline, percent } from "@/lib/feedbackFormat";
import { currentWeek, statusOf, totalOf } from "./progressBits";
import SectionAverages from "./SectionAverages";
import Summaries from "./Summaries";
import WeekProgress from "./WeekProgress";

function Heading({ children }) {
  return <h2 className="mb-4 px-1 font-display text-sm uppercase tracking-[0.18em] text-ink">{children}</h2>;
}

function Rates({ rates }) {
  if (!rates) return null;
  const items = [
    ["Late", rates.late],
    ["Under 25 minutes", rates.short],
    ["Virtual", rates.virtual],
  ];
  const waiting = items.every(([, value]) => typeof value !== "number");
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-3">
        {items.map(([label, value]) => (
          <div key={label} className="rounded-[24px] border border-line bg-paper px-4 py-4 text-center">
            <p className="font-display text-2xl text-ink">{percent(value)}</p>
            <p className="mt-1 text-xs text-muted">{label}</p>
          </div>
        ))}
      </div>
      {waiting && <p className="px-1 text-xs text-muted">Shows after 3 logged 1:1s.</p>}
    </div>
  );
}

function WeekList({ weeks }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-[30px] border border-line bg-paper">
      {[...weeks].reverse().map((week) => {
        const status = statusOf(week.status);
        return (
          <li key={week.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-sm">
            <span className="min-w-0 flex-1">
              <span className="text-ink">{week.label}</span>
              <span className="ml-2 text-xs text-muted">{formatDeadline(week.deadline)}</span>
            </span>
            <span className="text-ink-soft">
              {totalOf(week.counted)} / {totalOf(week.required)}
            </span>
            <span className={`rounded-full px-3 py-0.5 text-xs ${status.className}`}>{status.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

export default function ProgressView({ data, showHabits = false }) {
  const weeks = data?.weeks || [];
  const week = currentWeek(weeks, data?.currentWeekId);
  return (
    <div className="space-y-10">
      {week ? <WeekProgress week={week} carryOver={Boolean(data?.term?.carryOver)} /> : <p className="text-sm text-muted">No 1:1 weeks are set up yet.</p>}
      <section>
        <Heading>Averages this semester</Heading>
        <SectionAverages averages={data?.averages?.semester} />
      </section>
      {showHabits && (
        <section>
          <Heading>Habits</Heading>
          <Rates rates={data?.rates} />
        </section>
      )}
      <section>
        <Heading>Feedback summaries</Heading>
        <Summaries summaries={data?.summaries} weeks={weeks} />
      </section>
      {weeks.length > 0 && (
        <section>
          <Heading>All weeks</Heading>
          <WeekList weeks={weeks} />
        </section>
      )}
    </div>
  );
}
