"use client";

import { useState } from "react";
import { Label, Select } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import { graduationOptions, graduationValue, parseGraduationValue } from "@/lib/graduation";
import { pledgeClassLabel } from "@/lib/pledgeClass";

const GRAD_HINT = "When you finish your Georgia Tech undergrad degree, not a master's. This is when you move to alumni.";

export default function MemberSettings({ user, resume, onSave }) {
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const canHide = Boolean(resume) && user.role !== "pledge";
  const pc = pledgeClassLabel(user.pledgeClass);

  const setGraduation = async (value) => {
    setSaving(true);
    setNotice(null);
    try {
      await onSave({ graduation: parseGraduationValue(value) });
      setNotice({ tone: "success", text: "Saved your graduation semester." });
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Couldn't save. Try again." });
    } finally {
      setSaving(false);
    }
  };

  const setListed = async (listed) => {
    setSaving(true);
    setNotice(null);
    try {
      await onSave({ listed });
      setNotice({ tone: "success", text: listed ? "Your resume is on the Brothers page." : "Your resume is hidden from the Brothers page." });
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Couldn't save. Try again." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink-soft">Pledge class</span>
        {pc ? <span className="text-ink">{pc}</span> : <span className="text-xs text-muted">Set by an admin</span>}
      </div>

      <div>
        <Label htmlFor="undergradGraduation">
          <span title={GRAD_HINT}>Undergrad graduation</span>
        </Label>
        <Select
          id="undergradGraduation"
          value={graduationValue(user.graduation)}
          disabled={saving}
          onChange={(e) => setGraduation(e.target.value)}
          aria-describedby="undergradGraduationHelp"
        >
          <option value="">{user.graduation ? "Not set" : "Add your graduation semester"}</option>
          {graduationOptions(user.graduation).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
        <p id="undergradGraduationHelp" className="mt-1.5 text-xs text-muted">{GRAD_HINT}</p>
      </div>

      {canHide && (
        <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={resume.listed}
            disabled={saving}
            onChange={(e) => setListed(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-ink"
          />
          <span>
            Show my resume on the Brothers page
            <span className="mt-0.5 block text-xs text-muted">Pledges use it to find brothers for coffee chats.</span>
          </span>
        </label>
      )}

      <Notice tone={notice?.tone}>{notice?.text}</Notice>
    </div>
  );
}
