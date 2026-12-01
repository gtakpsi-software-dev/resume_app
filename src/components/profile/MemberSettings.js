"use client";

import { useState } from "react";
import { Label, Select } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import { graduationOptions, graduationValue, parseGraduationValue } from "@/lib/graduation";
import { pledgeClassLabel } from "@/lib/pledgeClass";
import { STANDINGS } from "@/lib/standing";

const GRAD_HINT = "Your undergraduate graduation from Georgia Tech, not a master's. This is when you move to alumni.";
const STANDING_HINT = "Moves up one year automatically each spring.";

export default function MemberSettings({ user, resume, onSave }) {
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const canHide = Boolean(resume) && user.role !== "pledge";
  const pc = pledgeClassLabel(user.pledgeClass);
  const fromSheet = Boolean(user.fromDirectory);

  const saveField = async (changes, text) => {
    setSaving(true);
    setNotice(null);
    try {
      await onSave(changes);
      setNotice({ tone: "success", text });
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Couldn't save. Try again." });
    } finally {
      setSaving(false);
    }
  };

  const setListed = (listed) =>
    saveField({ listed }, listed ? "Your resume shows on your Brothers card." : "Your resume is hidden from your Brothers card.");

  return (
    <div className="space-y-5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink-soft">Pledge class</span>
        {pc ? <span className="text-ink">{pc}</span> : <span className="text-xs text-muted">Set by an admin</span>}
      </div>

      <div>
        <Label htmlFor="graduation">
          <span title={GRAD_HINT}>Graduation</span>
        </Label>
        <Select
          id="graduation"
          value={graduationValue(user.graduation)}
          disabled={saving}
          onChange={(e) => saveField({ graduation: parseGraduationValue(e.target.value) }, "Saved your graduation semester.")}
          aria-describedby="graduationHelp"
        >
          <option value="">{user.graduation ? "Not set" : "Add your graduation semester"}</option>
          {graduationOptions(user.graduation).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
        <p id="graduationHelp" className="mt-1.5 text-xs text-muted">
          {GRAD_HINT}
          {fromSheet && " Your choice here wins over the chapter directory."}
        </p>
      </div>

      {fromSheet ? (
        <div>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-ink-soft">Class year</span>
            {user.standing ? <span className="text-ink">{user.standing}</span> : <span className="text-xs text-muted">Not in the directory</span>}
          </div>
          <p className="mt-1.5 text-xs text-muted">From the chapter directory. It moves up each spring. Report a correction below if it&apos;s wrong.</p>
        </div>
      ) : (
        <div>
          <Label htmlFor="standing">Class year</Label>
          <Select
            id="standing"
            value={user.standing || ""}
            disabled={saving}
            onChange={(e) => saveField({ standing: e.target.value || null }, "Saved your class year.")}
            aria-describedby="standingHelp"
          >
            <option value="">{user.standing ? "Not set" : "Add your class year"}</option>
            {STANDINGS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
          <p id="standingHelp" className="mt-1.5 text-xs text-muted">{STANDING_HINT}</p>
        </div>
      )}

      {canHide && (
        <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={resume.listed}
            disabled={saving}
            onChange={(e) => setListed(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-navy"
          />
          <span>
            Show my resume on my Brothers card
            <span className="mt-0.5 block text-xs text-muted">You stay in the directory either way.</span>
          </span>
        </label>
      )}

      <Notice tone={notice?.tone}>{notice?.text}</Notice>
    </div>
  );
}
