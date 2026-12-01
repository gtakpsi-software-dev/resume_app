"use client";

import { PillSelect, Select } from "@/components/ui/Field";
import { pledgeClassOptions, pledgeClassValue, parsePledgeClassValue } from "@/lib/pledgeClass";

export default function PledgeClassSelect({ value, onChange, variant = "field", className = "", placeholder = "No PC", ...rest }) {
  const Control = variant === "pill" ? PillSelect : Select;
  return (
    <Control
      value={pledgeClassValue(value)}
      onChange={(e) => onChange(parsePledgeClassValue(e.target.value))}
      className={`${rest.disabled ? "opacity-60" : ""} ${className}`}
      {...rest}
    >
      <option value="">{placeholder}</option>
      {pledgeClassOptions(value).map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Control>
  );
}
