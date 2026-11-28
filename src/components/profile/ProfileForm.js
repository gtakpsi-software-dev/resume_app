"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";

const FIELDS = [
  { key: "name", label: "Name", autoComplete: "name" },
  { key: "major", label: "Major" },
  { key: "graduationYear", label: "Graduation year", placeholder: "2027", inputMode: "numeric" },
  { key: "email", label: "Contact email", hint: "Shown on your resume card", type: "email", autoComplete: "email" },
  { key: "phone", label: "Phone", type: "tel", autoComplete: "tel" },
  { key: "linkedin", label: "LinkedIn", placeholder: "linkedin.com/in/you" },
];

const shown = (value) => (value === "Unspecified" ? "" : value || "");
const toForm = (resume) => Object.fromEntries(FIELDS.map(({ key }) => [key, shown(resume[key])]));

export default function ProfileForm({ resume, onSave }) {
  const [form, setForm] = useState(() => toForm(resume));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  const changed = FIELDS.some(({ key }) => form[key] !== shown(resume[key]));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const saved = await onSave(form);
      setForm(toForm(saved));
      setNotice({ tone: "success", text: "Saved." });
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Couldn't save. Try again." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {FIELDS.map(({ key, label, hint, ...input }) => (
        <div key={key}>
          <Label htmlFor={`profile-${key}`} hint={hint}>
            {label}
          </Label>
          <Input
            id={`profile-${key}`}
            value={form[key]}
            onChange={(e) => setForm((current) => ({ ...current, [key]: e.target.value }))}
            required={key === "name"}
            maxLength={120}
            {...input}
          />
        </div>
      ))}
      <Notice tone={notice?.tone}>{notice?.text}</Notice>
      <Button type="submit" className="w-full" disabled={!changed || saving}>
        {saving ? "Saving..." : "Save details"}
      </Button>
    </form>
  );
}
