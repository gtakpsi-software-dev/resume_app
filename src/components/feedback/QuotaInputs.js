import { Input, Label } from "@/components/ui/Field";
import { TYPES } from "@/lib/feedbackRubric";

export const blankQuota = () => Object.fromEntries(TYPES.map((t) => [t.key, 0]));

export const toQuota = (value) => Object.fromEntries(TYPES.map((t) => [t.key, Math.max(0, Number(value?.[t.key]) || 0)]));

export const quotaText = (quota) =>
  TYPES.filter((t) => quota?.[t.key])
    .map((t) => `${quota[t.key]} ${t.label.toLowerCase()}`)
    .join(" · ") || "None";

export default function QuotaInputs({ idPrefix, value, onChange, disabled }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {TYPES.map((t) => (
        <div key={t.key}>
          <Label htmlFor={`${idPrefix}-${t.key}`}>{t.label}</Label>
          <Input
            id={`${idPrefix}-${t.key}`}
            type="number"
            inputMode="numeric"
            min={0}
            max={20}
            value={value?.[t.key] ?? 0}
            disabled={disabled}
            onChange={(e) => onChange({ ...value, [t.key]: e.target.value === "" ? "" : Math.max(0, Math.min(20, Number(e.target.value))) })}
          />
        </div>
      ))}
    </div>
  );
}
