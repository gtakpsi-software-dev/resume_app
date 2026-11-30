"use client";

import { useState } from "react";
import { feedbackAPI } from "@/lib/api";
import { errorMessage } from "@/lib/feedbackFormat";
import Button from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";

export default function BulkWeeks({ onSaved, nextLabel = 1 }) {
  const [startChapterDate, setStart] = useState("");
  const [count, setCount] = useState(8);
  const [labelStart, setLabelStart] = useState(nextLabel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await feedbackAPI.createWeeks({ startChapterDate, count: Number(count), labelStart: Number(labelStart) });
      onSaved(`Added ${count} weeks.`);
    } catch (err) {
      setError(errorMessage(err, "Couldn't add those weeks."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-[30px] border border-dashed border-line bg-paper p-6">
      <div>
        <h3 className="font-display text-sm uppercase tracking-[0.12em] text-ink">Add weekly chapters</h3>
        <p className="mt-1 text-sm text-muted">Creates one week per chapter, a week apart, each due on the weekly deadline before that chapter.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="bulk-start">First chapter date</Label>
          <Input id="bulk-start" type="date" value={startChapterDate} onChange={(e) => setStart(e.target.value)} required disabled={busy} />
        </div>
        <div>
          <Label htmlFor="bulk-count">How many weeks</Label>
          <Input id="bulk-count" type="number" inputMode="numeric" min={1} max={20} value={count} onChange={(e) => setCount(e.target.value)} required disabled={busy} />
        </div>
        <div>
          <Label htmlFor="bulk-label" hint={`"Chapter ${labelStart || 1}"`}>First chapter number</Label>
          <Input id="bulk-label" type="number" inputMode="numeric" min={1} value={labelStart} onChange={(e) => setLabelStart(e.target.value)} required disabled={busy} />
        </div>
      </div>
      <Notice tone="error">{error}</Notice>
      <div className="flex justify-end">
        <Button size="sm" type="submit" disabled={busy}>{busy ? "Adding..." : "Add weeks"}</Button>
      </div>
    </form>
  );
}
