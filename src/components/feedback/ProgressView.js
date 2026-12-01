import { percent } from "@/lib/feedbackFormat";
import WeekView from "./WeekView";

function Rates({ rates }) {
  if (!rates) return null;
  const items = [
    ["Late", rates.late],
    ["Under 25 minutes", rates.short],
    ["Virtual", rates.virtual],
  ];
  const waiting = items.every(([, value]) => typeof value !== "number");
  return (
    <section>
      <h2 className="mb-4 px-1 font-display text-sm uppercase tracking-[0.18em] text-ink">Habits this semester</h2>
      <div className="grid grid-cols-3 gap-3">
        {items.map(([label, value]) => (
          <div key={label} className="rounded-[24px] border border-line bg-paper px-4 py-4 text-center">
            <p className="font-display text-2xl text-ink">{percent(value)}</p>
            <p className="mt-1 text-xs text-muted">{label}</p>
          </div>
        ))}
      </div>
      {waiting && <p className="mt-2 px-1 text-xs text-muted">Shows after 3 logged 1:1s.</p>}
    </section>
  );
}

export default function ProgressView({ data, week, showHabits = false }) {
  return (
    <div className="space-y-10">
      <WeekView data={data} week={week} lens={showHabits ? "pledgeEd" : "pledge"} />
      {showHabits && <Rates rates={data?.rates} />}
    </div>
  );
}
