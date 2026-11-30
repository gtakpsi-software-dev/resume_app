"use client";

import { useState } from "react";
import { feedbackAPI } from "@/lib/api";
import { errorMessage, toDate } from "@/lib/feedbackFormat";
import Button from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import Modal from "@/components/ui/Modal";
import Notice from "@/components/ui/Notice";
import QuotaInputs, { toQuota } from "./QuotaInputs";

const pad = (n) => String(n).padStart(2, "0");
const localDate = (value) => {
  if (!value) return "";
  const d = toDate(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const localDateTime = (value) => {
  if (!value) return "";
  const d = new Date(value);
  return `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function WeekForm({ week, term, nextLabel, onSaved, onClose }) {
  const [label, setLabel] = useState(week?.label || nextLabel || "");
  const [chapterDate, setChapterDate] = useState(localDate(week?.chapterDate));
  const [deadline, setDeadline] = useState(localDateTime(week?.deadline));
  const [override, setOverride] = useState(Boolean(week?.quota));
  const [quota, setQuota] = useState(() => toQuota(week?.quota || term?.defaultQuota));
  const [note, setNote] = useState(week?.note || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = {
      label: label.trim(),
      chapterDate: chapterDate || null,
      ...(deadline && { deadline: new Date(deadline).toISOString() }),
      quota: override ? toQuota(quota) : null,
      note: note.trim(),
    };
    try {
      if (week) await feedbackAPI.updateWeek(week.id, body);
      else await feedbackAPI.createWeeks(body);
      onSaved(week ? `Saved ${body.label}.` : `Added ${body.label}.`);
    } catch (err) {
      setError(errorMessage(err, "Couldn't save that week."));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5 p-6">
      <div>
        <Label htmlFor="week-label">Label</Label>
        <Input id="week-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Chapter 3" required maxLength={60} disabled={busy} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="week-chapter">Chapter date</Label>
          <Input id="week-chapter" type="date" value={chapterDate} onChange={(e) => setChapterDate(e.target.value)} required disabled={busy} />
        </div>
        <div>
          <Label htmlFor="week-deadline" hint={week ? undefined : "Blank uses the weekly deadline"}>Deadline</Label>
          <Input id="week-deadline" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} disabled={busy} />
        </div>
      </div>
      <label className="flex cursor-pointer items-center gap-3 text-sm text-ink">
        <input type="checkbox" checked={override} onChange={(e) => setOverride(e.target.checked)} disabled={busy} className="h-4 w-4 accent-ink" />
        Different quota this week (holidays, hell week)
      </label>
      {override && <QuotaInputs idPrefix="week-quota" value={quota} onChange={setQuota} disabled={busy} />}
      <div>
        <Label htmlFor="week-note" hint="Optional">Note</Label>
        <Input id="week-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Thanksgiving week" disabled={busy} />
      </div>
      <Notice tone="error">{error}</Notice>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button size="sm" type="submit" disabled={busy}>{busy ? "Saving..." : "Save week"}</Button>
      </div>
    </form>
  );
}

export default function WeekModal({ open, week, term, nextLabel, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} title={week ? `Edit ${week.label}` : "Add a week"} size="wide">
      {open && <WeekForm key={week?.id || "new"} week={week} term={term} nextLabel={nextLabel} onSaved={onSaved} onClose={onClose} />}
    </Modal>
  );
}
