"use client";

import { useState } from "react";
import { profileAPI } from "@/lib/api";
import Notice from "@/components/ui/Notice";

export default function OneOnOneToggle({ open, onChange }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const toggle = async (next) => {
    setSaving(true);
    setError("");
    try {
      const { data } = await profileAPI.setOneOnOnes(next);
      onChange(data.data.openToOneOnOnes);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
        <input
          type="checkbox"
          checked={Boolean(open)}
          disabled={saving}
          onChange={(e) => toggle(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-navy"
        />
        <span>
          Open to 1:1s with pledges this semester
          <span className="mt-0.5 block text-xs text-muted">
            Pledges only see brothers who turn this on. It switches off when the semester changes, so turn it back on each semester.
          </span>
        </span>
      </label>
      <Notice tone="error">{error}</Notice>
    </div>
  );
}
