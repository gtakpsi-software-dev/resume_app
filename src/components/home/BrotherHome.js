import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import DashCard, { Stat } from "./DashCard";
import { dueText } from "./dueText";

export default function BrotherHome({ data }) {
  if (!data?.term) {
    return (
      <DashCard eyebrow="Pledge 1:1s" title="Coffee chats">
        <p className="text-sm text-muted">There&apos;s no 1:1 plan this semester yet.</p>
        <Button href="/pledges" variant="outline" size="sm" className="mt-5">Browse pledges</Button>
      </DashCard>
    );
  }
  return (
    <DashCard eyebrow="Pledge 1:1s" title={data.week ? data.week.label : "Coffee chats"} action={{ href: "/one-on-ones", label: "My 1:1s" }}>
      {data.week && <p className="text-sm text-muted">{dueText(data.week.deadline)}</p>}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Stat value={data.mineThisWeek} label="You logged this week" />
        <Stat value={`${data.metCount}/${data.pledges}`} label="Pledges you've met" tone="text-success" />
      </div>
      {data.week && <Button href="/one-on-ones/new" size="sm" className="mt-5">Log a 1:1</Button>}
      {data.unmetTotal > 0 && (
        <div className="mt-6">
          <p className="text-xs uppercase tracking-[0.18em] text-muted">Haven&apos;t met yet</p>
          <ul className="mt-3 flex flex-wrap gap-3">
            {data.unmet.map((p) => (
              <li key={p.id}>
                <Link href={data.week ? `/one-on-ones/new?pledge=${p.id}` : "/pledges"} className="flex w-16 flex-col items-center gap-1 text-center" title={`Log a 1:1 with ${p.name}`}>
                  <Avatar name={p.name} photoUrl={p.photoUrl} size="sm" />
                  <span className="w-full truncate text-[0.7rem] text-ink-soft">{p.name.split(" ")[0]}</span>
                </Link>
              </li>
            ))}
            {data.unmetTotal > data.unmet.length && (
              <li className="flex w-16 items-center justify-center text-xs text-muted">+{data.unmetTotal - data.unmet.length}</li>
            )}
          </ul>
        </div>
      )}
    </DashCard>
  );
}
