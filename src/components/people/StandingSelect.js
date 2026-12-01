"use client";

import { PillSelect } from "@/components/ui/Field";
import { STANDINGS } from "@/lib/standing";

export default function StandingSelect({ value, onChange, className = "", ...rest }) {
  return (
    <PillSelect
      value={value || ""}
      onChange={(e) => onChange(e.target.value || null)}
      className={`${rest.disabled ? "opacity-60" : ""} ${className}`}
      {...rest}
    >
      <option value="">No year</option>
      {STANDINGS.map((s) => (
        <option key={s} value={s}>{s}</option>
      ))}
    </PillSelect>
  );
}
