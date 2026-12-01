"use client";

import { useEffect, useState } from "react";
import { LockClosedIcon } from "@heroicons/react/24/outline";
import { usersAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import { Input, Label, Select } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import { EDIT_GROUPS, FIELD_LABELS, STATUSES, TIERS } from "@/lib/directoryFields";

const OPTIONS = { status: STATUSES, tier: TIERS };
const HINTS = {
  directorships: "Separate with commas",
  birthday: "YYYY-MM-DD",
  pledgeClass: "e.g. Fall 2025",
  graduation: "e.g. Spring 2028",
};

function FieldInput({ name, value, onChange, disabled }) {
  const id = `dir-${name}`;
  if (OPTIONS[name]) {
    return (
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
        <option value="">{name === "tier" ? "No tier" : "Not set"}</option>
        {OPTIONS[name].map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </Select>
    );
  }
  return <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} />;
}

export default function DirectoryEditor({ personId, onSaved }) {
  const [loaded, setLoaded] = useState(null);
  const [values, setValues] = useState({});
  const [gtid, setGtid] = useState("");
  const [unlock, setUnlock] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const take = (data) => {
    setLoaded(data);
    setValues(data.values);
    setGtid("");
    setUnlock([]);
  };

  useEffect(() => {
    let cancelled = false;
    usersAPI
      .directory(personId)
      .then(({ data }) => {
        if (cancelled) return;
        setLoaded(data.data);
        setValues(data.data.values);
      })
      .catch((err) => !cancelled && setError(err.response?.data?.message || "Couldn't load their info."));
    return () => {
      cancelled = true;
    };
  }, [personId]);

  if (!loaded) return <div className="p-6">{error ? <Notice tone="error">{error}</Notice> : <Spinner />}</div>;

  const changed = Object.fromEntries(Object.entries(values).filter(([key, value]) => key !== "gtid" && value !== loaded.values[key]));
  if (gtid.trim()) changed.gtid = gtid.trim();
  const dirty = Object.keys(changed).length > 0 || unlock.length > 0;

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const { data } = await usersAPI.updateDirectory(personId, changed, unlock);
      take(data.data);
      onSaved(`Saved ${loaded.name}'s info.`);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const locked = (key) => loaded.locks.includes(key) && !unlock.includes(key);

  return (
    <div className="space-y-6 p-6">
      <p className="text-sm text-ink-soft">
        {loaded.fromDirectory ? "Imported from the chapter directory." : "Not in the directory yet."} Anything you change here is kept when the sheet is imported again, until you unlock it.
      </p>
      <Notice tone="error">{error}</Notice>
      {EDIT_GROUPS.map(({ title, keys }) => (
        <fieldset key={title} className="space-y-4">
          <legend className="mb-3 font-display text-xs uppercase tracking-[0.2em] text-muted">{title}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {keys.map((key) => (
              <div key={key}>
                <Label htmlFor={`dir-${key}`} hint={HINTS[key]}>
                  <span className="inline-flex items-center gap-1.5">
                    {FIELD_LABELS[key]}
                    {locked(key) && (
                      <button
                        type="button"
                        onClick={() => setUnlock((list) => [...list, key])}
                        title="Kept over the sheet. Click to let the next import update it."
                        className="inline-flex items-center gap-1 rounded-full border border-gold px-2 text-[0.7rem] text-gold-deep hover:bg-gold-soft"
                      >
                        <LockClosedIcon className="h-3 w-3" aria-hidden="true" />
                        Kept · unlock
                      </button>
                    )}
                  </span>
                </Label>
                <FieldInput name={key} value={values[key] || ""} onChange={(value) => setValues((v) => ({ ...v, [key]: value }))} disabled={saving} />
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      <div>
        <Label htmlFor="dir-gtid" hint={loaded.values.gtid ? "On file" : "Not on file"}>GTID</Label>
        <Input
          id="dir-gtid"
          value={gtid}
          onChange={(e) => setGtid(e.target.value)}
          inputMode="numeric"
          autoComplete="off"
          placeholder={loaded.values.gtid ? "Type a new one to replace it" : "9 digits"}
          disabled={saving}
        />
        <p className="mt-1.5 text-xs text-muted">Stored scrambled for matching only. Nobody can read it back.</p>
      </div>
      <div className="flex justify-end gap-3 border-t border-line pt-5">
        <Button size="sm" onClick={save} disabled={saving || !dirty}>{saving ? "Saving..." : "Save"}</Button>
      </div>
    </div>
  );
}
