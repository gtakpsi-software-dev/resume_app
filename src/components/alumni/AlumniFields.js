"use client";

import { Input, Label, Select, Textarea } from "@/components/ui/Field";

const TERMS = ["Spring", "Fall"];

export const BLANK_ALUM = {
  firstName: "", lastName: "", altName: "", status: "active", industry: "", company: "", position: "",
  email: "", phone: "", linkedin: "", gradTerm: "", gradYear: "", major: "",
  pledgeTerm: "", pledgeYear: "", chapterRoles: "", city: "", region: "",
};

export const toForm = (alum) => ({
  ...BLANK_ALUM,
  ...Object.fromEntries(Object.keys(BLANK_ALUM).filter((key) => alum[key]).map((key) => [key, String(alum[key])])),
  gradTerm: alum.graduation?.term || "",
  gradYear: alum.graduation?.year ? String(alum.graduation.year) : "",
  pledgeTerm: alum.pledgeClass?.term || "",
  pledgeYear: alum.pledgeClass?.year ? String(alum.pledgeClass.year) : "",
});

export const toPayload = ({ gradTerm, gradYear, pledgeTerm, pledgeYear, ...rest }) => ({
  ...rest,
  graduation: gradYear ? { year: gradYear, term: gradTerm || null } : null,
  pledgeClass: pledgeYear ? { year: pledgeYear, term: pledgeTerm || null } : null,
});

export function Section({ title, children }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-1 w-full border-b-2 border-gold/50 pb-2 font-display text-xs uppercase tracking-[0.2em] text-navy">{title}</legend>
      {children}
    </fieldset>
  );
}

function TermYear({ id, label, term, year, onTerm, onYear }) {
  return (
    <div>
      <Label htmlFor={`${id}Year`}>{label}</Label>
      <div className="grid grid-cols-[1fr_6rem] gap-2">
        <Select id={`${id}Term`} aria-label={`${label} term`} value={term} onChange={onTerm}>
          <option value="">Term</option>
          {[...TERMS, ...(term && !TERMS.includes(term) ? [term] : [])].map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
        <Input id={`${id}Year`} inputMode="numeric" maxLength={4} placeholder="Year" value={year} onChange={onYear} />
      </div>
    </div>
  );
}

export default function AlumniFields({ form, update, industries, requireEmail = false, showAltName = false, children }) {
  return (
    <>
      <Section title="Name">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label htmlFor="firstName" hint="Required">First name</Label><Input id="firstName" autoComplete="given-name" required value={form.firstName} onChange={update("firstName")} /></div>
          <div><Label htmlFor="lastName" hint="Required">Last name</Label><Input id="lastName" autoComplete="family-name" required value={form.lastName} onChange={update("lastName")} /></div>
          {showAltName && (
            <div className="sm:col-span-2"><Label htmlFor="altName" hint="Optional">Also goes by</Label><Input id="altName" autoComplete="nickname" value={form.altName} onChange={update("altName")} /></div>
          )}
        </div>
        {children}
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
          <div><Label htmlFor="company">Company or school</Label><Input id="company" autoComplete="organization" value={form.company} onChange={update("company")} /></div>
          <div><Label htmlFor="position">Position</Label><Input id="position" autoComplete="organization-title" value={form.position} onChange={update("position")} /></div>
        </div>
      </Section>

      <Section title="Contact">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><Label htmlFor="email" hint={requireEmail ? "Required" : undefined}>Email</Label><Input id="email" type="email" autoComplete="email" required={requireEmail} value={form.email} onChange={update("email")} /></div>
          <div><Label htmlFor="phone">Phone</Label><Input id="phone" type="tel" autoComplete="tel" value={form.phone} onChange={update("phone")} /></div>
        </div>
        <div><Label htmlFor="linkedin">LinkedIn</Label><Input id="linkedin" value={form.linkedin} onChange={update("linkedin")} placeholder="linkedin.com/in/name" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></div>
      </Section>

      <Section title="Chapter">
        <div className="grid gap-4 sm:grid-cols-2">
          <TermYear id="grad" label="Graduated" term={form.gradTerm} year={form.gradYear} onTerm={update("gradTerm")} onYear={update("gradYear")} />
          <TermYear id="pledge" label="Pledged" term={form.pledgeTerm} year={form.pledgeYear} onTerm={update("pledgeTerm")} onYear={update("pledgeYear")} />
        </div>
        <div><Label htmlFor="major">Major</Label><Input id="major" value={form.major} onChange={update("major")} /></div>
        <div><Label htmlFor="chapterRoles">Chapter positions</Label><Textarea id="chapterRoles" rows={2} value={form.chapterRoles} onChange={update("chapterRoles")} placeholder="VP of Finance (2019 - 2020)" /></div>
      </Section>

      <Section title="Location">
        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <div><Label htmlFor="city">City</Label><Input id="city" autoComplete="address-level2" value={form.city} onChange={update("city")} /></div>
          <div><Label htmlFor="region">State</Label><Input id="region" autoComplete="address-level1" value={form.region} onChange={update("region")} placeholder="GA" /></div>
        </div>
      </Section>
    </>
  );
}
