"use client";

import { useState } from "react";
import { usersAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import { Label, Textarea } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import { pledgeClassLabel } from "@/lib/pledgeClass";

const GROUPS = [
  { value: "brother", label: "Brothers" },
  { value: "pledge", label: "Pledges" },
];

const BATCH = 500;

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

function Section({ title, count, children }) {
  if (!count) return null;
  return (
    <details className="rounded-2xl border border-line" open={count <= 8}>
      <summary className="cursor-pointer px-4 py-3 text-sm text-ink">
        {title} <span className="text-muted">({count})</span>
      </summary>
      <ul className="max-h-48 space-y-1 overflow-y-auto border-t border-line px-4 py-3 text-sm text-ink-soft">{children}</ul>
    </details>
  );
}

function Preview({ plan, group, removeMissing, setRemoveMissing }) {
  const groupLabel = GROUPS.find((g) => g.value === group).label.toLowerCase();
  const stats = [
    ["New", plan.added.length],
    ["Updated", plan.updated.length],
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

      <Section title="New to the roster" count={plan.added.length}>
        {plan.added.map((p) => (
          <li key={p.email}>
            {p.firstName} {p.lastName}{" "}
            <span className="text-muted">· {[p.email, p.role, p.pledgeClass && `PC ${pledgeClassLabel(p.pledgeClass)}${p.pledgeClassAuto ? " (current)" : ""}`, p.standing].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </Section>
      <Section title="Changes" count={plan.updated.length}>
        {plan.updated.map((p) => (
          <li key={p.email}>{p.firstName} {p.lastName} <span className="text-muted">· {p.changes.join(", ")}</span></li>
        ))}
      </Section>
      <Section title="Imported with a note" count={plan.notes?.length || 0}>
        {(plan.notes || []).map((n) => (
          <li key={n.line}>Row {n.line}{n.email && ` (${n.email})`} <span className="text-muted">· {n.reason}</span></li>
        ))}
      </Section>
      <Section title="Skipped rows" count={plan.skipped.length}>
        {plan.skipped.map((s) => (
          <li key={s.line}>Row {s.line}{s.email && ` (${s.email})`} <span className="text-muted">· {s.reason}</span></li>
        ))}
      </Section>

      {plan.notListed.length > 0 && (
        <div className="rounded-2xl border border-line p-4">
          <p className="text-sm text-ink">
            {plural(plan.notListed.length, groupLabel.slice(0, -1))} with access {plan.notListed.length === 1 ? "isn't" : "aren't"} on this roster.
          </p>
          <p className="mt-1 text-sm text-muted">{plan.notListed.map((p) => p.name).join(", ")}</p>
          <label className="mt-3 flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={removeMissing} onChange={(e) => setRemoveMissing(e.target.checked)} className="h-4 w-4 accent-navy" />
            Remove their access
          </label>
        </div>
      )}
    </div>
  );
}

export default function RosterImport({ onDone, onCancel }) {
  const [group, setGroup] = useState("brother");
  const [text, setText] = useState("");
  const [plan, setPlan] = useState(null);
  const [removeMissing, setRemoveMissing] = useState(false);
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
      const { data } = await usersAPI.importRoster(text, group, dryRun);
      return data.data;
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't read that roster. Try again.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const preview = async () => {
    const result = await send(true);
    if (!result) return;
    setRemoveMissing(false);
    setPlan(result);
  };

  const save = async () => {
    const result = await send(false);
    if (!result) return;
    const saved = `Roster saved: ${result.added.length} added, ${result.updated.length} updated`;
    const removed = removeMissing ? result.notListed.map((p) => p.id) : [];
    try {
      for (let i = 0; i < removed.length; i += BATCH) {
        await usersAPI.update(removed.slice(i, i + BATCH), { isActive: false });
      }
    } catch {
      onDone(`${saved}. Removing access failed, so use the Remove buttons for anyone who shouldn't be here.`);
      return;
    }
    onDone(`${saved}${removed.length ? `, ${removed.length} removed` : ""}.`);
  };

  if (plan) {
    return (
      <div className="space-y-5 p-6">
        <Notice tone="error">{error}</Notice>
        <Preview plan={plan} group={group} removeMissing={removeMissing} setRemoveMissing={setRemoveMissing} />
        <div className="flex justify-end gap-3 border-t border-line pt-5">
          <Button variant="outline" size="sm" onClick={() => setPlan(null)} disabled={busy}>Back</Button>
          <Button size="sm" onClick={save} disabled={busy || (!plan.added.length && !plan.updated.length && !removeMissing)}>
            {busy ? "Saving..." : "Save roster"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-6">
      <Notice tone="error">{error}</Notice>
      <div>
        <p className="mb-1.5 text-sm text-ink-soft">This roster is for</p>
        <div className="inline-flex rounded-full border border-line p-1">
          {GROUPS.map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => setGroup(g.value)}
              className={`rounded-full px-4 py-1.5 text-sm ${group === g.value ? "bg-navy text-paper" : "text-ink-soft hover:text-ink"}`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <Label htmlFor="roster" hint="First name, last name, email, PC and Standing (optional)">Paste from a spreadsheet</Label>
        <Textarea
          id="roster"
          rows={9}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"First Name\tLast Name\tEmail\tPC\tStanding\nGeorge\tBurdell\tgburdell3@gatech.edu\tFall 2025\tSophomore"}
          className="font-mono text-xs"
        />
        <label className="hit mt-2 inline-block cursor-pointer text-sm text-muted underline underline-offset-4 hover:text-ink">
          or choose a CSV file
          <input type="file" accept=".csv,.tsv,.txt,text/csv" onChange={readFile} className="sr-only" />
        </label>
      </div>
      <p className="text-xs text-muted">
        Nothing changes until you review and save. Admins keep their role, and a role column (Brother, Pledge) overrides the choice above.
      </p>
      <div className="flex justify-end gap-3 border-t border-line pt-5">
        <Button variant="outline" size="sm" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button size="sm" onClick={preview} disabled={busy || !text.trim()}>{busy ? "Reading..." : "Review"}</Button>
      </div>
    </div>
  );
}
