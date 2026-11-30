"use client";

import { SCORE_LABELS, SCORES } from "@/lib/feedbackRubric";
import ChoiceGroup from "./ChoiceGroup";

const OPTIONS = SCORES.map((score) => ({ value: score, label: String(score), ariaLabel: `${score}, ${SCORE_LABELS[score]}` }));

export default function RatingField({ id, metric, value, onChange }) {
  const labelId = `${id}-label`;
  return (
    <fieldset className="space-y-3">
      <legend id={labelId} className="font-display text-sm uppercase tracking-[0.1em] text-ink">
        {metric.label}
      </legend>
      <ChoiceGroup
        labelId={labelId}
        options={OPTIONS}
        value={value}
        onChange={onChange}
        optionClassName="font-display text-lg"
      />
      <div className="flex justify-between px-1 text-[0.7rem] uppercase tracking-[0.12em] text-muted" aria-hidden="true">
        <span>Poor</span>
        <span>Exceptional</span>
      </div>
      <p className={`min-h-[3.25rem] rounded-2xl px-4 py-3 text-sm leading-snug ${value ? "bg-mist text-ink" : "text-muted"}`} aria-live="polite">
        {value ? (
          <>
            <span className="font-display uppercase tracking-[0.1em]">{SCORE_LABELS[value]}.</span> {metric.rubric[value]}
          </>
        ) : (
          "Tap a score to see what it means."
        )}
      </p>
    </fieldset>
  );
}
