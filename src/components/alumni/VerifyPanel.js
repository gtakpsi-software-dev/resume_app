"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
import Button, { buttonClass } from "@/components/ui/Button";
import { Input, Label, Select } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import { lastChecked } from "./VerifyList";

const FIELDS = ["company", "position", "industry", "city", "region", "linkedin", "status"];

const toForm = (alum) => ({ ...Object.fromEntries(FIELDS.map((key) => [key, alum[key] || ""])), status: alum.status || "active" });

const linkedinSearch = (alum) =>
  `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${alum.name} Georgia Tech`)}`;

const googleSearch = (alum) => `https://www.google.com/search?q=${encodeURIComponent(`"${alum.name}" site:linkedin.com/in`)}`;

const classLine = (alum) =>
  [
    alum.graduation?.year && `Class of ${alum.graduation.year}`,
    alum.pledgeClass?.year && `Pledged ${[alum.pledgeClass.term, alum.pledgeClass.year].filter(Boolean).join(" ")}`,
  ]
    .filter(Boolean)
    .join(" · ");

const onFile = (alum) =>
  [
    [alum.position, alum.company].filter(Boolean).join(" at "),
    [alum.city, alum.region].filter(Boolean).join(", "),
    alum.industry,
    alum.status === "retired" && "Retired",
  ].filter(Boolean);

const external = { target: "_blank", rel: "noopener noreferrer" };

export default function VerifyPanel({ alum, industries, busy, error, onCheck, onSkip }) {
  const [form, setForm] = useState(() => toForm(alum));
  const firstField = useRef(null);

  useEffect(() => {
    firstField.current?.focus({ preventScroll: true });
  }, []);

  const saved = toForm(alum);
  const changed = FIELDS.filter((key) => form[key].trim() !== saved[key]);
  const update = (key) => (e) => setForm((current) => ({ ...current, [key]: e.target.value }));
  const hint = (key) => (changed.includes(key) ? "Changed" : undefined);

  const submit = (e) => {
    e.preventDefault();
    onCheck(Object.fromEntries(changed.map((key) => [key, form[key].trim()])));
  };

  const facts = onFile(alum);
  const checked = lastChecked(alum.lastVerifiedAt);

  return (
    <form onSubmit={submit} className="rounded-[30px] border border-line bg-paper p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-xl uppercase tracking-[0.08em] text-ink">{alum.name}</h2>
          <p className="mt-1 text-sm text-muted">
            {[classLine(alum), alum.lastVerifiedByName ? `${checked} by ${alum.lastVerifiedByName}` : checked]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={alum.linkedin || linkedinSearch(alum)} {...external} className={buttonClass({ size: "sm" })}>
            {alum.linkedin ? "Open LinkedIn" : "Search LinkedIn"}
            <ArrowTopRightOnSquareIcon className="h-4 w-4" />
          </a>
          <a href={googleSearch(alum)} {...external} className={buttonClass({ variant: "outline", size: "sm" })}>
            Google
          </a>
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-mist px-5 py-4">
        <p className="font-display text-xs uppercase tracking-[0.2em] text-muted">On file</p>
        {facts.length ? (
          <ul className="mt-2 space-y-0.5 text-sm text-ink">
            {facts.map((fact) => <li key={fact}>{fact}</li>)}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ink-soft">Nothing about their work yet.</p>
        )}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="verifyCompany" hint={hint("company")}>Company or school</Label>
          <Input id="verifyCompany" ref={firstField} value={form.company} onChange={update("company")} />
        </div>
        <div>
          <Label htmlFor="verifyPosition" hint={hint("position")}>Position</Label>
          <Input id="verifyPosition" value={form.position} onChange={update("position")} />
        </div>
        <div>
          <Label htmlFor="verifyIndustry" hint={hint("industry")}>Industry</Label>
          <Select id="verifyIndustry" value={form.industry} onChange={update("industry")}>
            <option value="">Not listed</option>
            {industries.map((i) => <option key={i} value={i}>{i}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="verifyLinkedin" hint={hint("linkedin")}>LinkedIn URL</Label>
          <Input id="verifyLinkedin" type="text" inputMode="url" placeholder="linkedin.com/in/..." value={form.linkedin} onChange={update("linkedin")} />
        </div>
        <div>
          <Label htmlFor="verifyCity" hint={hint("city")}>City</Label>
          <Input id="verifyCity" value={form.city} onChange={update("city")} />
        </div>
        <div>
          <Label htmlFor="verifyRegion" hint={hint("region")}>State</Label>
          <Input id="verifyRegion" value={form.region} onChange={update("region")} />
        </div>
      </div>

      <label className="mt-5 flex w-fit cursor-pointer items-center gap-3 text-sm text-ink">
        <input
          type="checkbox"
          checked={form.status === "retired"}
          onChange={(e) => setForm((current) => ({ ...current, status: e.target.checked ? "retired" : "active" }))}
          className="h-4 w-4 accent-navy"
        />
        Retired
        {changed.includes("status") && <span className="text-xs text-muted">Changed</span>}
      </label>

      <Notice tone="error" className="mt-5">{error}</Notice>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <p className="text-xs text-muted">Press Enter to save and move to the next alum.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={onSkip} disabled={busy}>Skip</Button>
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? "Saving..." : changed.length ? `Save ${changed.length} & next` : "No change · next"}
          </Button>
        </div>
      </div>
    </form>
  );
}
