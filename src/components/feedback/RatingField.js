"use client";

import { SCORE_LABELS } from "@/lib/feedbackRubric";
import { scoreColor, scoreTint } from "@/lib/score";
import ScoreButtons from "./score/ScoreButtons";

export default function RatingField({ id, metric, value, onChange }) {
  const labelId = `${id}-label`;
  return (
    <fieldset className="space-y-3">
      <legend id={labelId} className="font-display text-sm uppercase tracking-[0.1em] text-ink">
        {metric.label}
      </legend>
      <ScoreButtons labelId={labelId} value={value} onChange={onChange} />
      <p
        className="flex min-h-[3.25rem] items-center rounded-2xl border-l-4 px-4 pb-2.5 pt-3 text-sm leading-snug"
        style={value ? { borderColor: scoreColor(value), background: scoreTint(value) } : { borderColor: "transparent" }}
        aria-live="polite"
      >
        <span>
        {value ? (
          <>
            <span className="font-display uppercase tracking-[0.1em] text-ink">
              {value} · {SCORE_LABELS[value]}.
            </span>{" "}
            <span className="text-ink-soft">{metric.rubric[value]}</span>
          </>
        ) : (
          <span className="text-muted">Tap a score to see what it means.</span>
        )}
        </span>
      </p>
    </fieldset>
  );
}
