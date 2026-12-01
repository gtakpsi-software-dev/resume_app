"use client";

import { useState } from "react";
import { feedbackAPI } from "@/lib/api";
import { errorMessage } from "@/lib/feedbackFormat";
import Button from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import Modal from "@/components/ui/Modal";
import Notice from "@/components/ui/Notice";
import QuotaInputs, { blankQuota, toQuota } from "./QuotaInputs";

function AdjustForm({ target, onSaved, onClose }) {
  const { pledge, week, cell } = target;
  const [quota, setQuota] = useState(() => toQuota(cell?.required));
  const [note, setNote] = useState(cell?.adjustmentNote || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (nextQuota, message) => {
    setBusy(true);
    setError("");
    try {
      await feedbackAPI.adjust(week.id, pledge.id, nextQuota, nextQuota ? note.trim() : "");
      onSaved(message);
    } catch (err) {
      setError(errorMessage(err, "Couldn't save that change."));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 p-6">
      <p className="text-sm text-ink-soft">
        Change what <span className="text-ink">{pledge.name}</span> owes for <span className="text-ink">{week.label}</span>. Other pledges keep the week&apos;s normal requirement.
      </p>
      <QuotaInputs idPrefix="adjust" value={quota} onChange={setQuota} disabled={busy} />
      <div>
        <Label htmlFor="adjust-note" hint="Optional">Note</Label>
        <Input id="adjust-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Sick, excused, etc." disabled={busy} />
      </div>
      <Notice tone="error">{error}</Notice>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => save(blankQuota(), `Excused ${pledge.name} for ${week.label}.`)} disabled={busy}>
            Excuse this week
          </Button>
          {cell?.adjusted && (
            <Button size="sm" variant="ghost" onClick={() => save(null, `Reset ${pledge.name}'s requirement for ${week.label}.`)} disabled={busy}>
              Reset to normal
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button size="sm" onClick={() => save(toQuota(quota), `Updated ${pledge.name}'s requirement for ${week.label}.`)} disabled={busy}>
            {busy ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function AdjustModal({ target, onClose, onSaved }) {
  return (
    <Modal open={Boolean(target)} onClose={onClose} title="Adjust requirement" size="wide">
      {target && <AdjustForm key={`${target.pledge.id}-${target.week.id}`} target={target} onSaved={onSaved} onClose={onClose} />}
    </Modal>
  );
}
