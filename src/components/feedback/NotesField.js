"use client";

import { Label, Textarea } from "@/components/ui/Field";
import { NOTES_MAX, NOTES_MIN } from "@/lib/feedbackRubric";

export default function NotesField({ id, label, value, onChange, required = true, placeholder }) {
  const length = value.trim().length;
  const short = required && length < NOTES_MIN;
  const hint = required ? (short ? `${NOTES_MIN - length} more characters` : "Required") : "Optional";
  return (
    <div>
      <Label htmlFor={id} hint={hint}>
        {label}
      </Label>
      <Textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={NOTES_MAX}
        rows={5}
        required={required}
        placeholder={placeholder}
      />
    </div>
  );
}
