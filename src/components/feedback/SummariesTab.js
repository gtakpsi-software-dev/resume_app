"use client";

import { useState } from "react";
import { feedbackAPI } from "@/lib/api";
import { errorMessage, formatDeadline } from "@/lib/feedbackFormat";
import Button from "@/components/ui/Button";
import { Label, Select } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";

const generatedCount = (result) => (Array.isArray(result.generated) ? result.generated.length : Number(result.generated) || 0);

export default function SummariesTab({ weeks, pledges }) {
  const closed = weeks.filter((w) => new Date(w.deadline) < new Date());
  const [weekId, setWeekId] = useState(closed[closed.length - 1]?.id || "");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const nameOf = (id) => pledges.find((p) => String(p.id) === String(id))?.name || "A pledge";

  const run = async () => {
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const { data } = await feedbackAPI.runSummaries(weekId || undefined);
      setResult(data.data);
    } catch (err) {
      setError(errorMessage(err, "Couldn't generate summaries."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-[30px] border border-line bg-paper p-6">
        <div>
          <h2 className="font-display text-sm uppercase tracking-[0.12em] text-ink">Weekly summaries</h2>
          <p className="mt-1 text-sm text-muted">
            Combines each pledge&apos;s notes for a week into general themes, with no names or quotes. Pledges with fewer than 3 1:1s that week are skipped. Running it again replaces that week&apos;s summaries.
          </p>
        </div>
        {closed.length === 0 ? (
          <p className="text-sm text-muted">No week has passed its deadline yet.</p>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[14rem] flex-1">
              <Label htmlFor="summary-week">Week</Label>
              <Select id="summary-week" value={weekId} onChange={(e) => setWeekId(e.target.value)} disabled={busy}>
                {closed.map((w) => (
                  <option key={w.id} value={w.id}>{w.label} · due {formatDeadline(w.deadline)}</option>
                ))}
              </Select>
            </div>
            <Button onClick={run} disabled={busy}>{busy ? "Summarizing..." : "Generate summaries"}</Button>
          </div>
        )}
        <Notice tone="error">{error}</Notice>
      </section>
      {result && (
        <section className="space-y-3 rounded-[30px] border border-line bg-paper p-6 text-sm">
          {result.configured === false && (
            <Notice>{result.reason || "AI summaries aren't set up on the server yet, so nothing was written. An admin needs to add the API key."}</Notice>
          )}
          <p className="text-ink">
            {result.week?.label ? `${result.week.label}: ` : ""}
            {generatedCount(result)} {generatedCount(result) === 1 ? "summary" : "summaries"} written.
          </p>
          {result.skipped?.length > 0 && (
            <ul className="space-y-1 text-ink-soft">
              {result.skipped.map((s) => (
                <li key={s.pledgeId}>
                  {s.name || nameOf(s.pledgeId)}: <span className="text-muted">{s.reason}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted">Pledges see their summary on their My 1:1s page. Open a pledge from the Overview to read theirs.</p>
        </section>
      )}
    </div>
  );
}
