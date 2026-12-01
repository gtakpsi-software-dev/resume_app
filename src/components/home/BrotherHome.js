import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import DashCard, { Stat } from "./DashCard";
import { dueText } from "./dueText";

const TYPE_LABEL = { networking: "Networking", brotherhood: "Brotherhood" };

function ThisWeekList({ entries, total }) {
  if (!entries.length) {
    return <p className="mt-6 rounded-2xl bg-mist px-4 py-3 text-sm text-muted">You haven&apos;t logged a 1:1 this week.</p>;
  }
  return (
    <div className="mt-6">
      <p className="text-sm text-ink">Logged this week</p>
      <ul className="mt-2 divide-y divide-line">
        {entries.map((entry) => (
          <li key={entry.id}>
            <Link href={`/one-on-ones/${entry.id}`} className="flex min-h-12 items-center gap-3 py-2 hover:text-navy">
              <Avatar name={entry.pledge?.name || "Pledge"} photoUrl={entry.pledge?.photoUrl} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm text-ink">{entry.pledge?.name || "Former pledge"}</span>
              <span className="shrink-0 text-xs text-muted">
                {TYPE_LABEL[entry.type] || entry.type}
                {entry.pending && " · awaiting approval"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {total > entries.length && <p className="mt-2 text-xs text-muted">+{total - entries.length} more in My 1:1s</p>}
    </div>
  );
}

function OpenNudge({ open }) {
  if (open !== false) return null;
  return (
    <p className="mb-4 rounded-2xl border border-gold/40 bg-gold-soft/60 px-4 py-3 text-sm text-ink-soft">
      Pledges can&apos;t see you this semester.{" "}
      <Link href="/profile" className="text-ink underline underline-offset-4">Open up for 1:1s on your profile</Link>.
    </p>
  );
}

export default function BrotherHome({ data }) {
  if (!data?.term) {
    return (
      <DashCard title="Pledge 1:1s">
        <OpenNudge open={data?.openToOneOnOnes} />
        <p className="text-sm text-muted">There&apos;s no 1:1 plan this semester yet.</p>
        <Button href="/pledges" variant="outline" size="sm" className="mt-5">Browse pledges</Button>
      </DashCard>
    );
  }
  return (
    <DashCard title={data.week ? `1:1s · ${data.week.label}` : "Pledge 1:1s"} action={{ href: "/one-on-ones", label: "My 1:1s" }}>
      <OpenNudge open={data.openToOneOnOnes} />
      {data.week ? (
        <p className="text-sm text-muted">{dueText(data.week.deadline)}</p>
      ) : (
        <p className="text-sm text-muted">No 1:1 week is open right now.</p>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Stat value={data.mineThisWeek} label="Logged this week" />
        <Stat value={data.semesterTotal ?? 0} label="This semester" />
      </div>
      {data.week && (
        <div className="mt-5 flex flex-wrap gap-3">
          <Button href="/one-on-ones/new" size="sm">Log a 1:1</Button>
          <Button href="/pledges" variant="outline" size="sm">Browse pledges</Button>
        </div>
      )}
      {data.week && <ThisWeekList entries={data.thisWeek || []} total={data.mineThisWeek} />}
    </DashCard>
  );
}
