"use client";

import { useCallback, useEffect, useState } from "react";
import { bigsAPI } from "@/lib/api";
import { pledgeClassLabel } from "@/lib/pledgeClass";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";
import BigPicker from "./BigPicker";

const STATUS_TEXT = {
  user: "Waiting for them to confirm.",
  alumni: "Waiting for an officer to confirm.",
  lineage: "Waiting for an officer to check this name.",
};

function Requests({ requests, onAnswer, busy }) {
  if (!requests.length) return null;
  return (
    <ul className="space-y-2">
      {requests.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-mist px-4 py-3">
          <span className="text-sm text-ink">
            Is <strong className="font-semibold">{r.name}</strong> your little?
          </span>
          <span className="flex gap-2">
            <Button size="sm" disabled={busy} onClick={() => onAnswer(r.id, true)}>Yes</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onAnswer(r.id, false)}>No</Button>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function YourBig({ children }) {
  const [state, setState] = useState(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const { data } = await bigsAPI.mine();
      setState(data.data);
    } catch {
      setState(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (request) => {
    setBusy(true);
    setError("");
    try {
      await request();
      setEditing(false);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save that. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!state) return null;
  const { big, canEdit, locked, requests } = state;
  const showPicker = canEdit && (editing || !big);

  return (
    <div className="space-y-4 rounded-[30px] bg-paper p-6">
      <h2 className="font-display uppercase tracking-[0.08em]">Your big</h2>
      <Requests requests={requests} busy={busy} onAnswer={(id, yes) => run(() => (yes ? bigsAPI.confirm(id) : bigsAPI.decline(id)))} />
      {big && !editing && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-ink">{big.name}</p>
            {pledgeClassLabel(big.pledgeClass) && <p className="text-xs text-muted">PC {pledgeClassLabel(big.pledgeClass)}</p>}
            {big.status === "pending" && <p className="mt-1 text-xs text-muted">{STATUS_TEXT[big.kind]}</p>}
          </div>
          {canEdit && (
            <button type="button" onClick={() => setEditing(true)} className="hit text-xs text-muted underline underline-offset-4 hover:text-ink">
              Change
            </button>
          )}
        </div>
      )}
      {!big && !canEdit && <p className="text-sm text-muted">No big on file yet. Ask an officer to add yours.</p>}
      {showPicker && (
        <>
          <p className="text-sm text-ink-soft">Pick your big so the family tree is right. They&apos;ll get a quick confirm.</p>
          <BigPicker
            allowNotListed
            disabled={busy}
            onPick={(person) => run(() => bigsAPI.setMine({ kind: person.kind, id: person.id }))}
            onNotListed={(details) => run(() => bigsAPI.setMine({ notListed: details }))}
          />
          {editing && (
            <button type="button" onClick={() => setEditing(false)} className="hit text-xs text-muted underline underline-offset-4 hover:text-ink">
              Cancel
            </button>
          )}
        </>
      )}
      {locked && !canEdit && big && <p className="text-xs text-muted">Bigs are locked. Ask an officer if yours is wrong.</p>}
      <Notice tone="error">{error}</Notice>
      {children}
    </div>
  );
}
