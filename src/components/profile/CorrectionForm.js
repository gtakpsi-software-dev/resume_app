"use client";

import { useState } from "react";
import { profileAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import { Input, Label, Select, Textarea } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import { CORRECTABLE, FIELD_LABELS } from "@/lib/directoryFields";

export default function CorrectionForm({ currentOf, onDone, onCancel }) {
  const [field, setField] = useState(CORRECTABLE[0]);
  const [proposed, setProposed] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const current = currentOf(field);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { data } = await profileAPI.reportCorrection({ field, proposed, note });
      onDone(data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't send that. Try again.");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5 p-6">
      <p className="text-sm text-ink-soft">
        Your info comes from the chapter directory, so an admin checks changes before they show up.
      </p>
      <Notice tone="error">{error}</Notice>
      <div>
        <Label htmlFor="correctionField">What&apos;s wrong</Label>
        <Select id="correctionField" value={field} onChange={(e) => setField(e.target.value)}>
          {CORRECTABLE.map((key) => (
            <option key={key} value={key}>{FIELD_LABELS[key]}</option>
          ))}
        </Select>
        <p className="mt-1.5 text-xs text-muted">Right now: {current || "blank"}</p>
      </div>
      <div>
        <Label htmlFor="correctionValue">It should be</Label>
        <Input id="correctionValue" value={proposed} maxLength={300} onChange={(e) => setProposed(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="correctionNote" hint="Optional">Note for the admin</Label>
        <Textarea id="correctionNote" rows={3} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="flex justify-end gap-3 border-t border-line pt-5">
        <Button variant="outline" size="sm" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" size="sm" disabled={saving || (!proposed.trim() && !note.trim())}>
          {saving ? "Sending..." : "Send to an admin"}
        </Button>
      </div>
    </form>
  );
}
