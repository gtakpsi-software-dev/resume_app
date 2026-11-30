import Link from "next/link";
import DashCard from "./DashCard";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const STEPS = (data) => [
  { title: "Import the roster", detail: `${plural(data.currentPledges, "pledge")} in this semester's class`, done: data.currentPledges > 0 },
  { title: "Cross over pledges", detail: data.olderPledges ? `${plural(data.olderPledges, "pledge")} from an earlier class` : "No one waiting to cross over", done: data.olderPledges === 0 },
  { title: "Graduate brothers", detail: data.graduatesDue ? `${plural(data.graduatesDue, "brother")} due to graduate` : "No one due to graduate", done: data.graduatesDue === 0 },
];

export default function AdminHome({ data }) {
  return (
    <DashCard eyebrow="Admin" title="Semester routine" action={{ href: "/admin/people", label: "People" }}>
      <ol className="space-y-3">
        {STEPS(data).map((step, i) => (
          <li key={step.title} className="flex items-start gap-3">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${step.done ? "bg-success text-paper" : "bg-gold-soft text-gold-deep"}`}
              aria-label={step.done ? "Nothing to do" : "Needs attention"}
            >
              {step.done ? "✓" : i + 1}
            </span>
            <span>
              <span className="block text-sm text-ink">{step.title}</span>
              <span className="block text-xs text-muted">{step.detail}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-5 text-xs text-muted">
        {data.brothers} brothers · {data.pledges} pledges · {data.notSignedUp} not signed up yet ·{" "}
        <Link href="/admin/people" className="hit text-navy underline underline-offset-4">Manage</Link>
      </p>
    </DashCard>
  );
}
