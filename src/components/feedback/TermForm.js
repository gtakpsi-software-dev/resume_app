"use client";

import { useState } from "react";
import { feedbackAPI } from "@/lib/api";
import { errorMessage } from "@/lib/feedbackFormat";
import Button from "@/components/ui/Button";
import { Input, Label, Select } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import QuotaInputs, { toQuota } from "./QuotaInputs";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const currentTerm = () => {
  const now = new Date();
  return { term: now.getMonth() >= 7 ? "Fall" : "Spring", year: now.getFullYear() };
};

const initial = (term) =>
  term
    ? {
        term: term.term,
        year: term.year,
        defaultQuota: toQuota(term.defaultQuota),
        carryOver: Boolean(term.carryOver),
        deadlineWeekday: term.deadlineWeekday ?? 4,
        deadlineTime: term.deadlineTime || "12:00",
      }
    : { ...currentTerm(), defaultQuota: { networking: 3, brotherhood: 2, alumni: 0 }, carryOver: false, deadlineWeekday: 4, deadlineTime: "12:00" };

export default function TermForm({ term, onSaved }) {
  const [form, setForm] = useState(() => initial(term));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = { ...form, year: Number(form.year), deadlineWeekday: Number(form.deadlineWeekday), defaultQuota: toQuota(form.defaultQuota) };
    try {
      if (term) await feedbackAPI.updateTerm(term.id, body);
      else await feedbackAPI.createTerm(body);
      onSaved(term ? "Saved the semester settings." : "Semester plan created. Add its weeks next.");
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the semester settings."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6 rounded-[30px] border border-line bg-paper p-6">
      <div>
        <h2 className="font-display text-base uppercase tracking-[0.12em] text-ink">{term ? "Semester settings" : "Start this semester's plan"}</h2>
        <p className="mt-1 text-sm text-muted">The default quota applies to every week unless you override a week below.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="term-term">Semester</Label>
          <Select id="term-term" value={form.term} onChange={(e) => set({ term: e.target.value })} disabled={Boolean(term) || busy}>
            <option value="Fall">Fall</option>
            <option value="Spring">Spring</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="term-year">Year</Label>
          <Input id="term-year" type="number" inputMode="numeric" value={form.year} onChange={(e) => set({ year: e.target.value })} disabled={Boolean(term) || busy} />
        </div>
      </div>
      <div>
        <p className="mb-3 text-sm text-ink-soft">Default 1:1s per week</p>
        <QuotaInputs idPrefix="term-quota" value={form.defaultQuota} onChange={(defaultQuota) => set({ defaultQuota })} disabled={busy} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="term-day">Weekly deadline day</Label>
          <Select id="term-day" value={form.deadlineWeekday} onChange={(e) => set({ deadlineWeekday: Number(e.target.value) })} disabled={busy}>
            {WEEKDAYS.map((day, index) => (
              <option key={day} value={index}>{day}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="term-time" hint="Eastern time">Deadline time</Label>
          <Input id="term-time" type="time" value={form.deadlineTime} onChange={(e) => set({ deadlineTime: e.target.value })} disabled={busy} />
        </div>
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-mist px-4 py-3 text-sm">
        <input
          type="checkbox"
          checked={form.carryOver}
          onChange={(e) => set({ carryOver: e.target.checked })}
          disabled={busy}
          className="mt-0.5 h-4 w-4 shrink-0 accent-ink"
        />
        <span>
          <span className="block text-ink">Extra 1:1s carry over</span>
          <span className="block text-muted">When a pledge does more than a week needs, the extra ones count toward the next week (same type).</span>
        </span>
      </label>
      <Notice tone="error">{error}</Notice>
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>{busy ? "Saving..." : term ? "Save settings" : "Create plan"}</Button>
      </div>
    </form>
  );
}
