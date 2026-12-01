"use client";

import { useEffect, useState } from "react";
import { alumniAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import { Label, Select } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import AlumniFields, { BLANK_ALUM, toForm, toPayload } from "./AlumniFields";
import AlumniHistory from "./AlumniHistory";

const STATUSES = [
  { value: "active", label: "Active" },
  { value: "retired", label: "Retired" },
  { value: "deceased", label: "Deceased (hidden from members)" },
];

export default function AlumniEditor({ alumId, industries, onSaved, onCancel }) {
  const [form, setForm] = useState(alumId ? null : BLANK_ALUM);
  const [record, setRecord] = useState(null);
  const [tab, setTab] = useState("details");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  useEffect(() => {
    if (!alumId) return;
    let active = true;
    alumniAPI
      .get(alumId)
      .then(({ data }) => {
        if (!active) return;
        setRecord(data.data);
        setForm(toForm(data.data));
      })
      .catch((err) => active && setError(err.response?.data?.message || "Couldn't load this alum."));
    return () => {
      active = false;
    };
  }, [alumId]);

  const update = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const name = `${form?.firstName || ""} ${form?.lastName || ""}`.trim();

  const run = async (action, message) => {
    setBusy(true);
    setError("");
    try {
      const { data } = await action();
      onSaved(data.unchanged ? "No changes to save." : message);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save. Try again.");
      setBusy(false);
    }
  };

  const save = (e) => {
    e.preventDefault();
    if (alumId) run(() => alumniAPI.update(alumId, { ...toPayload(form), updatedAt: record.updatedAt }), `Saved ${name}.`);
    else run(() => alumniAPI.create(toPayload(form)), `Added ${name} to the directory.`);
  };

  const toggleArchive = () =>
    record.archivedAt
      ? run(() => alumniAPI.restore(alumId), `Restored ${name}.`)
      : run(() => alumniAPI.archive(alumId), `Archived ${name}. Find them under Archived.`);

  if (!form) return error ? <div className="p-6"><Notice tone="error">{error}</Notice></div> : <Spinner />;

  return (
    <div>
      {alumId && (
        <div className="flex gap-2 border-b border-line px-6 py-3">
          {["details", "history"].map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-full px-4 py-1.5 text-sm capitalize ${tab === key ? "bg-navy text-paper" : "text-ink-soft hover:text-ink"}`}
            >
              {key}
            </button>
          ))}
        </div>
      )}

      {tab === "history" ? (
        <div className="p-6"><AlumniHistory alumId={alumId} /></div>
      ) : (
        <form onSubmit={save} className="space-y-8 p-6">
          <Notice tone="error">{error}</Notice>
          {record?.possibleDuplicate && <Notice>Another alum has the same name. Check it isn&apos;t the same person before editing.</Notice>}

          <AlumniFields form={form} update={update} industries={industries} showAltName>
            <div>
              <Label htmlFor="status">Status</Label>
              <Select id="status" value={form.status} onChange={update("status")}>
                {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
            </div>
          </AlumniFields>

          <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-wrap items-center gap-3 border-t border-line bg-paper px-6 py-4">
            {record && (confirmArchive || record.archivedAt ? (
              <Button variant={record.archivedAt ? "outline" : "danger"} size="sm" onClick={toggleArchive} disabled={busy}>
                {record.archivedAt ? "Restore" : `Archive ${form.firstName}`}
              </Button>
            ) : (
              <button type="button" onClick={() => setConfirmArchive(true)} className="hit text-sm text-muted underline underline-offset-4 hover:text-danger">
                Archive
              </button>
            ))}
            <div className="ml-auto flex gap-3">
              <Button variant="outline" size="sm" onClick={onCancel} disabled={busy}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy}>{busy ? "Saving..." : alumId ? "Save" : "Add alum"}</Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
