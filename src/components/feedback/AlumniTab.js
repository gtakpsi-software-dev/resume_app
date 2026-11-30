"use client";

import { useCallback, useEffect, useState } from "react";
import { feedbackAPI } from "@/lib/api";
import { errorMessage, formatDay } from "@/lib/feedbackFormat";
import Button from "@/components/ui/Button";
import { Input, Label, Select } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

const today = () => new Date().toISOString().slice(0, 10);

function LogForm({ pledges, onLogged }) {
  const [form, setForm] = useState({ pledgeId: "", alumName: "", date: today(), note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await feedbackAPI.logAlumni({ ...form, alumName: form.alumName.trim(), note: form.note.trim() });
      const pledge = pledges.find((p) => p.id === form.pledgeId);
      setForm((current) => ({ ...current, alumName: "", note: "" }));
      onLogged(`Logged an alumni 1:1 for ${pledge?.name || "that pledge"}.`);
    } catch (err) {
      setError(errorMessage(err, "Couldn't log that alumni 1:1."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-[30px] border border-line bg-paper p-6">
      <div>
        <h2 className="font-display text-sm uppercase tracking-[0.12em] text-ink">Log an alumni 1:1</h2>
        <p className="mt-1 text-sm text-muted">Use this after you see the pledge&apos;s thank-you email to the alum.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="alum-pledge">Pledge</Label>
          <Select id="alum-pledge" value={form.pledgeId} onChange={(e) => set({ pledgeId: e.target.value })} required disabled={busy}>
            <option value="">Choose a pledge</option>
            {pledges.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="alum-name">Alum</Label>
          <Input id="alum-name" value={form.alumName} onChange={(e) => set({ alumName: e.target.value })} required maxLength={120} placeholder="Alum's name" disabled={busy} />
        </div>
        <div>
          <Label htmlFor="alum-date">Date of the 1:1</Label>
          <Input id="alum-date" type="date" value={form.date} max={today()} onChange={(e) => set({ date: e.target.value })} required disabled={busy} />
        </div>
        <div>
          <Label htmlFor="alum-note" hint="Optional">Note</Label>
          <Input id="alum-note" value={form.note} onChange={(e) => set({ note: e.target.value })} maxLength={200} disabled={busy} />
        </div>
      </div>
      <Notice tone="error">{error}</Notice>
      <div className="flex justify-end">
        <Button size="sm" type="submit" disabled={busy}>{busy ? "Logging..." : "Log 1:1"}</Button>
      </div>
    </form>
  );
}

export default function AlumniTab({ onChanged }) {
  const [pledges, setPledges] = useState([]);
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    feedbackAPI
      .alumni()
      .then(({ data }) => setItems(data.data || []))
      .catch((err) => {
        setItems([]);
        setError(errorMessage(err, "Couldn't load alumni 1:1s."));
      });
  }, []);

  useEffect(() => {
    load();
    feedbackAPI.pledges().then(({ data }) => setPledges(data.data || [])).catch(() => setPledges([]));
  }, [load]);

  const remove = async (item) => {
    setError("");
    try {
      await feedbackAPI.removeAlumni(item.id);
      setItems((current) => current.filter((i) => i.id !== item.id));
      onChanged("Removed that alumni 1:1.");
    } catch (err) {
      setError(errorMessage(err, "Couldn't remove that alumni 1:1."));
    }
  };

  return (
    <div className="space-y-6">
      <LogForm
        pledges={pledges}
        onLogged={(message) => {
          load();
          onChanged(message);
        }}
      />
      <Notice tone="error">{error}</Notice>
      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <p className="px-1 text-sm text-muted">No alumni 1:1s logged this semester.</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[30px] border border-line bg-paper">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="text-ink">
                  {item.pledge?.name || "Pledge"} <span className="text-muted">with</span> {item.alumName}
                </p>
                <p className="text-xs text-muted">
                  {formatDay(item.date || item.createdAt)}
                  {item.week?.label && ` · ${item.week.label}`}
                  {item.loggedBy && ` · logged by ${typeof item.loggedBy === "string" ? item.loggedBy : item.loggedBy.name}`}
                </p>
              </div>
              <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/5" onClick={() => remove(item)}>Remove</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
