import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import DashCard, { Stat } from "./DashCard";
import { dueText } from "./dueText";

const SHOWN = 6;

export default function PledgeEdHome({ data }) {
  if (!data?.term) {
    return (
      <DashCard eyebrow="Pledge ed" title="Set up the semester" action={{ href: "/pledge-ed", label: "Plan" }}>
        <p className="text-sm text-muted">Create this semester&apos;s plan and add its weeks so brothers can start logging 1:1s.</p>
      </DashCard>
    );
  }
  return (
    <DashCard eyebrow="Pledge ed" title={data.week ? `${data.week.label} check-in` : "Pledge class"} action={{ href: "/pledge-ed", label: "Dashboard" }}>
      {data.week && <p className="text-sm text-muted">{dueText(data.week.deadline)}</p>}
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat value={data.behind.length} label="Still owe 1:1s" tone={data.behind.length ? "text-danger" : "text-success"} />
        <Stat value={data.onTrack} label="On track" tone="text-success" />
        <Stat value={data.pendingVirtual} label="Virtual to approve" tone={data.pendingVirtual ? "text-gold-deep" : "text-ink"} />
      </div>
      {data.behind.length > 0 && (
        <ul className="mt-5 divide-y divide-line">
          {data.behind.slice(0, SHOWN).map((p) => (
            <li key={p.id}>
              <Link href={`/pledge-ed/pledges/${p.id}`} className="flex items-center gap-3 py-2.5 hover:text-navy">
                <Avatar name={p.name} photoUrl={p.photoUrl} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                <span className="shrink-0 text-xs text-danger">{p.owed} to go</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data.lastClosed && (
        <p className="mt-5 text-xs text-muted">
          {data.lastClosed.label}: {data.lastClosed.summaries ? `${data.lastClosed.summaries} summaries written` : "no summaries yet"} ·{" "}
          <Link href="/pledge-ed" className="hit text-navy underline underline-offset-4">Summaries</Link>
        </p>
      )}
    </DashCard>
  );
}
