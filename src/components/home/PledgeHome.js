import Link from "next/link";
import { SECTIONS } from "@/lib/feedbackRubric";
import Button from "@/components/ui/Button";
import ScoreGauge from "@/components/feedback/score/ScoreGauge";
import { statusOf, typeRows } from "@/components/feedback/progressBits";
import DashCard from "./DashCard";
import { dueText } from "./dueText";

function TypeBar({ row }) {
  const met = row.counted >= row.required;
  const width = row.required ? Math.min(100, (row.counted / row.required) * 100) : 100;
  return (
    <li className="space-y-1">
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-ink-soft">{row.label}</span>
        <span className={met ? "text-success" : "text-ink"}>
          <span className="font-display text-base">{row.counted}</span> / {row.required}
          {row.pending > 0 && <span className="ml-1 text-xs text-muted">(+{row.pending} pending)</span>}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-mist" aria-hidden="true">
        <div className={`h-full rounded-full ${met ? "bg-success" : "bg-navy"}`} style={{ width: `${width}%` }} />
      </div>
    </li>
  );
}

export default function PledgeHome({ data }) {
  if (!data?.term) {
    return (
      <DashCard eyebrow="Your 1:1s" title="Not started yet">
        <p className="text-sm text-muted">Pledge eds haven&apos;t set up this semester&apos;s 1:1 plan yet.</p>
      </DashCard>
    );
  }
  const week = data.current;
  const rows = week ? typeRows(week) : [];
  const status = week && statusOf(week.status);
  const last = data.lastWeek;
  return (
    <>
      <DashCard eyebrow="Your 1:1s" title={week ? week.label : "No open week"} action={{ href: "/my-one-on-ones", label: "My 1:1s" }}>
        {week ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted">{dueText(week.deadline)}</p>
              <span className={`rounded-full px-3 py-0.5 text-xs ${status.className}`}>{status.label}</span>
            </div>
            {rows.length ? (
              <ul className="mt-5 space-y-4">{rows.map((row) => <TypeBar key={row.key} row={row} />)}</ul>
            ) : (
              <p className="mt-5 text-sm text-muted">No 1:1s required this week.</p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted">There isn&apos;t a 1:1 week open right now.</p>
        )}
      </DashCard>
      <DashCard eyebrow="Last week" title={last ? `${last.label} scores` : "Scores"} action={last ? { href: "/my-one-on-ones", label: "Details" } : null}>
        {last?.scores ? (
          <div className="grid grid-cols-3 gap-1 sm:flex sm:flex-wrap sm:justify-around sm:gap-4">
            {SECTIONS.map((s) => (
              <ScoreGauge key={s.key} size="sm" label={s.label} value={last.scores[s.key]?.avg ?? null} caption={last.scores[s.key]?.avg == null ? "Needs 3 1:1s" : undefined} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Scores show up here after each Thursday deadline, once brothers&apos; feedback is final.</p>
        )}
        {last?.hasSummary && (
          <p className="mt-5 text-sm">
            <Link href="/my-one-on-ones" className="hit text-navy underline underline-offset-4">Read what brothers said</Link>
          </p>
        )}
        {!last && <Button href="/brothers" variant="outline" size="sm" className="mt-5">Find brothers to meet</Button>}
      </DashCard>
    </>
  );
}
