"use client";

import { useState } from "react";
import { usersAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import { Label, Textarea } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import ImportSection from "./ImportSection";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

function Preview({ plan, restore, onToggle }) {
  const kept = plan.updated.filter((u) => u.kept.length);
  const review = plan.updated.filter((u) => u.review.length);
  const changed = plan.updated.filter((u) => u.changes.length);
  const stats = [
    ["New", plan.added.length],
    ["Updated", changed.length],
    ["Unchanged", plan.unchanged],
    ["Skipped", plan.skipped.length],
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-2 text-center">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-mist px-2 py-3">
            <p className="font-display text-xl">{value}</p>
            <p className="text-xs uppercase tracking-[0.15em] text-muted">{label}</p>
          </div>
        ))}
      </div>

      {plan.warnings.map((warning) => (
        <Notice key={warning} tone="error">{warning}</Notice>
      ))}

      <ImportSection title="New brothers" count={plan.added.length}>
        {plan.added.map((p) => (
          <li key={p.email}>
            {p.firstName} {p.lastName} <span className="text-muted">· {[p.email, p.status].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </ImportSection>
      <ImportSection title="Changes" count={changed.length}>
        {changed.map((p) => (
          <li key={p.id}>
            {p.name} <span className="text-muted">· {p.changes.join(", ")}</span>
          </li>
        ))}
      </ImportSection>
      {review.length > 0 && (
        <div className="rounded-2xl border border-gold/40 bg-gold-soft/40 p-4 text-sm">
          <p className="text-ink">In the sheet but not an active brother in the app. Tick anyone who should be.</p>
          <ul className="mt-3 space-y-2">
            {review.map((p) => (
              <li key={p.id}>
                <label className="flex items-center gap-2 text-ink">
                  <input type="checkbox" checked={restore.has(p.id)} onChange={() => onToggle(p.id)} className="h-4 w-4 accent-navy" />
                  {p.name} <span className="text-muted">· {p.review.join(", ")}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Ticked people become active brothers. Everyone else keeps their current access, though their sheet info still updates.</p>
        </div>
      )}
      <ImportSection title="Possible matches, not imported" count={plan.possibleMatches.length}>
        {plan.possibleMatches.map((m) => (
          <li key={m.line}>
            Row {m.line} ({m.name}, {m.email}) <span className="text-muted">· GT email matches {m.match.name} ({m.match.email}). Fix the email on People or in the sheet.</span>
          </li>
        ))}
      </ImportSection>
      <ImportSection title="Kept because of an approved correction" count={kept.length}>
        {kept.map((p) => (
          <li key={p.id}>
            {p.name} <span className="text-muted">· {p.kept.join(", ")}</span>
          </li>
        ))}
      </ImportSection>
      <ImportSection title="Imported with a note" count={plan.notes.length}>
        {plan.notes.map((n) => (
          <li key={`${n.line}-${n.reason}`}>Row {n.line} ({n.email}) <span className="text-muted">· {n.reason}</span></li>
        ))}
      </ImportSection>
      <ImportSection title="Skipped rows" count={plan.skipped.length}>
        {plan.skipped.map((s) => (
          <li key={`${s.line}-${s.reason}`}>Row {s.line}{s.email && ` (${s.email})`} <span className="text-muted">· {s.reason}</span></li>
        ))}
      </ImportSection>

      {plan.notInSheet.length > 0 && (
        <div className="rounded-2xl border border-line p-4 text-sm">
          <p className="text-ink">{plural(plan.notInSheet.length, "brother")} on People {plan.notInSheet.length === 1 ? "isn't" : "aren't"} in this sheet.</p>
          <p className="mt-1 text-muted">{plan.notInSheet.map((p) => p.name).join(", ")}</p>
          <p className="mt-2 text-xs text-muted">Nothing happens to them. Remove their access on People if they left.</p>
        </div>
      )}
    </div>
  );
}

export default function DirectoryImport({ onDone, onCancel }) {
  const [text, setText] = useState("");
  const [plan, setPlan] = useState(null);
  const [restore, setRestore] = useState(() => new Set());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const readFile = async (e) => {
    const file = e.target.files?.[0];
    if (file) setText(await file.text());
    e.target.value = "";
  };

  const send = async (dryRun) => {
    setBusy(true);
    setError("");
    try {
      const { data } = await usersAPI.importDirectory(text, dryRun, [...restore]);
      return data.data;
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't read that file. Try again.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const preview = async () => {
    const result = await send(true);
    if (!result) return;
    setRestore(new Set());
    setPlan(result);
  };

  const save = async () => {
    const result = await send(false);
    if (!result) return;
    const changed = result.updated.filter((u) => u.changes.length).length;
    onDone(`Directory saved: ${result.added.length} added, ${changed} updated${restore.size ? `, ${restore.size} made active brothers` : ""}.`);
  };

  const toggle = (id) =>
    setRestore((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (plan) {
    const hasChanges = plan.added.length || plan.updated.length || restore.size;
    return (
      <div className="space-y-5 p-6">
        <Notice tone="error">{error}</Notice>
        <Preview plan={plan} restore={restore} onToggle={toggle} />
        <div className="flex justify-end gap-3 border-t border-line pt-5">
          <Button variant="outline" size="sm" onClick={() => setPlan(null)} disabled={busy}>Back</Button>
          <Button size="sm" onClick={save} disabled={busy || !hasChanges}>{busy ? "Saving..." : "Save directory"}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-6">
      <Notice tone="error">{error}</Notice>
      <p className="text-sm text-ink-soft">
        In the brotherhood directory sheet, open the Brothers tab and use File, Download, CSV. Logins use each brother&apos;s personal email.
      </p>
      <div>
        <Label htmlFor="directoryFile">Brothers tab as CSV</Label>
        <label className="flex min-h-24 cursor-pointer items-center justify-center rounded-2xl border border-dashed border-line px-4 text-sm text-muted hover:border-navy hover:text-ink">
          {text ? `${text.split(/\r?\n/).filter(Boolean).length - 1} rows loaded. Choose another file to replace.` : "Choose the CSV file"}
          <input id="directoryFile" type="file" accept=".csv,.tsv,.txt,text/csv" onChange={readFile} className="sr-only" />
        </label>
      </div>
      <details className="text-sm">
        <summary className="hit cursor-pointer text-muted underline underline-offset-4 hover:text-ink">or paste it instead</summary>
        <Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} className="mt-3 font-mono text-xs" aria-label="Paste the Brothers tab" />
      </details>
      <p className="text-xs text-muted">
        Nothing changes until you review and save. Race is never read, and GTIDs are only stored scrambled for matching. Fields fixed through an approved correction keep their fixed value.
      </p>
      <div className="flex justify-end gap-3 border-t border-line pt-5">
        <Button variant="outline" size="sm" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button size="sm" onClick={preview} disabled={busy || !text.trim()}>{busy ? "Reading..." : "Review"}</Button>
      </div>
    </div>
  );
}
