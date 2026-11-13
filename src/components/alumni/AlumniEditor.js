"use client";

import { useEffect, useState } from "react";
import { alumniAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import { Input, Label, Select, Textarea } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import AlumniHistory from "./AlumniHistory";

const TERMS = ["Spring", "Summer", "Fall", "Winter"];
const STATUSES = [
  { value: "active", label: "Active" },
  { value: "retired", label: "Retired" },
  { value: "deceased", label: "Deceased (hidden from members)" },
];

const blank = {
  firstName: "", lastName: "", status: "active", industry: "", company: "", position: "",
  email: "", phone: "", linkedin: "", gradTerm: "", gradYear: "", major: "",
  pledgeTerm: "", pledgeYear: "", chapterRoles: "", city: "", region: "",
};

const toForm = (alum) => ({
  ...blank,
  ...Object.fromEntries(Object.keys(blank).filter((key) => alum[key]).map((key) => [key, String(alum[key])])),
  gradTerm: alum.graduation?.term || "",
  gradYear: alum.graduation?.year ? String(alum.graduation.year) : "",
  pledgeTerm: alum.pledgeClass?.term || "",
  pledgeYear: alum.pledgeClass?.year ? String(alum.pledgeClass.year) : "",
});

const toPayload = ({ gradTerm, gradYear, pledgeTerm, pledgeYear, ...rest }, updatedAt) => ({
  ...rest,
  graduation: gradYear ? { year: gradYear, term: gradTerm || null } : null,
  pledgeClass: pledgeYear ? { year: pledgeYear, term: pledgeTerm || null } : null,
  ...(updatedAt && { updatedAt }),
});

function TermYear({ id, label, term, year, onTerm, onYear }) {
  return (
    <div>
      <Label htmlFor={`${id}Year`}>{label}</Label>
      <div className="grid grid-cols-[1fr_6rem] gap-2">
        <Select id={`${id}Term`} aria-label={`${label} term`} value={term} onChange={onTerm}>
          <option value="">Term</option>
          {TERMS.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
        <Input id={`${id}Year`} inputMode="numeric" maxLength={4} placeholder="Year" value={year} onChange={onYear} />
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-1 font-display text-xs uppercase tracking-[0.2em] text-muted">{title}</legend>
      {children}
    </fieldset>
  );
}

export default function AlumniEditor({ alumId, industries, onSaved, onCancel }) {
  const [form, setForm] = useState(alumId ? null : blank);
  const [record, setRecord] = useState(null);
  const [tab, setTab] = useState("details");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  useEffect(() => {
    if (!alumId) return;
    alumniAPI
      .get(alumId)
      .then(({ data }) => {
        setRecord(data.data);
        setForm(toForm(data.data));
      })
      .catch((err) => setError(err.response?.data?.message || "Couldn't load this alum."));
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
    if (alumId) run(() => alumniAPI.update(alumId, toPayload(form, record.updatedAt)), `Saved ${name}.`);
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
              className={`rounded-full px-4 py-1.5 text-sm capitalize ${tab === key ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"}`}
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

          <Section title="Name">
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="firstName">First name</Label><Input id="firstName" required value={form.firstName} onChange={update("firstName")} /></div>
              <div><Label htmlFor="lastName">Last name</Label><Input id="lastName" required value={form.lastName} onChange={update("lastName")} /></div>
            </div>
            <div>
              <Label htmlFor="status">Status</Label>
              <Select id="status" value={form.status} onChange={update("status")}>
                {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
            </div>
          </Section>

          <Section title="Work">
            <div>
              <Label htmlFor="industry">Industry</Label>
              <Select id="industry" value={form.industry} onChange={update("industry")}>
                <option value="">Not listed</option>
                {industries.map((i) => <option key={i} value={i}>{i}</option>)}
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="company">Company or school</Label><Input id="company" value={form.company} onChange={update("company")} /></div>
              <div><Label htmlFor="position">Position</Label><Input id="position" value={form.position} onChange={update("position")} /></div>
            </div>
          </Section>

          <Section title="Contact">
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="email">Email</Label><Input id="email" type="email" value={form.email} onChange={update("email")} /></div>
              <div><Label htmlFor="phone">Phone</Label><Input id="phone" type="tel" value={form.phone} onChange={update("phone")} /></div>
            </div>
            <div><Label htmlFor="linkedin">LinkedIn</Label><Input id="linkedin" value={form.linkedin} onChange={update("linkedin")} placeholder="linkedin.com/in/name" /></div>
          </Section>

          <Section title="Chapter">
            <div className="grid gap-4 sm:grid-cols-2">
              <TermYear id="grad" label="Graduated" term={form.gradTerm} year={form.gradYear} onTerm={update("gradTerm")} onYear={update("gradYear")} />
              <TermYear id="pledge" label="Pledged" term={form.pledgeTerm} year={form.pledgeYear} onTerm={update("pledgeTerm")} onYear={update("pledgeYear")} />
            </div>
            <div><Label htmlFor="major">Major</Label><Input id="major" value={form.major} onChange={update("major")} /></div>
            <div><Label htmlFor="chapterRoles">In the chapter</Label><Textarea id="chapterRoles" rows={2} value={form.chapterRoles} onChange={update("chapterRoles")} placeholder="VP of Finance (2019 - 2020)" /></div>
          </Section>

          <Section title="Location">
            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <div><Label htmlFor="city">City</Label><Input id="city" value={form.city} onChange={update("city")} /></div>
              <div><Label htmlFor="region">State</Label><Input id="region" value={form.region} onChange={update("region")} placeholder="GA" /></div>
            </div>
          </Section>

          <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-wrap items-center gap-3 border-t border-line bg-paper px-6 py-4">
            {record && (confirmArchive || record.archivedAt ? (
              <Button variant={record.archivedAt ? "outline" : "danger"} size="sm" onClick={toggleArchive} disabled={busy}>
                {record.archivedAt ? "Restore" : `Archive ${form.firstName}`}
              </Button>
            ) : (
              <button type="button" onClick={() => setConfirmArchive(true)} className="text-sm text-muted underline underline-offset-4 hover:text-danger">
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
