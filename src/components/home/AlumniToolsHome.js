import Button from "@/components/ui/Button";
import DashCard, { Stat } from "./DashCard";

export default function AlumniToolsHome({ data }) {
  const share = data.total ? Math.round((data.fresh / data.total) * 100) : 0;
  return (
    <DashCard eyebrow="Alumni relations" title="Directory upkeep">
      <div className="grid grid-cols-3 gap-3">
        <Stat value={`${share}%`} label={`Checked in ${Math.round(data.freshDays / 30)} months`} tone={share >= 50 ? "text-success" : "text-ink"} />
        <Stat value={data.never} label="Never checked" />
        <Stat value={data.pendingUpdates} label="Updates to review" tone={data.pendingUpdates ? "text-gold-deep" : "text-ink"} />
      </div>
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-mist" aria-hidden="true">
        <div className="h-full rounded-full bg-gold" style={{ width: `${share}%` }} />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button href="/alumni/verify" size="sm">{data.mine ? `Finish your ${data.mine}` : "LinkedIn check"}</Button>
        <Button href="/alumni/updates" variant="outline" size="sm">Review updates</Button>
      </div>
    </DashCard>
  );
}
