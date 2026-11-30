"use client";

import { PillSelect } from "@/components/ui/Field";
import { graduationLabel, graduationOptions, graduationValue, parseGraduationValue } from "@/lib/graduation";

export default function GraduationSelect({ value, onChange, className = "", ...rest }) {
  return (
    <PillSelect
      value={graduationValue(value)}
      onChange={(e) => onChange(parseGraduationValue(e.target.value))}
      className={`${rest.disabled ? "opacity-60" : ""} ${className}`}
      {...rest}
    >
      <option value="">No grad</option>
      {graduationOptions(value).map((option) => (
        <option key={option.value} value={option.value}>
          {graduationLabel(parseGraduationValue(option.value))}
        </option>
      ))}
    </PillSelect>
  );
}
