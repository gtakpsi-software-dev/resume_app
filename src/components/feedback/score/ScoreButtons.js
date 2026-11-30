"use client";

import { useRef } from "react";
import { SCORE_LABELS, SCORES } from "@/lib/feedbackRubric";
import { scoreColor, scoreInk, scoreTint } from "@/lib/score";

const MOVES = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export default function ScoreButtons({ labelId, value, onChange }) {
  const refs = useRef([]);
  const focusIndex = value ? SCORES.indexOf(value) : 0;

  const handleKey = (event, index) => {
    const step = MOVES[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (index + step + SCORES.length) % SCORES.length;
    onChange(SCORES[next]);
    refs.current[next]?.focus();
  };

  return (
    <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-5 gap-2">
      {SCORES.map((score, index) => {
        const checked = score === value;
        return (
          <button
            key={score}
            ref={(el) => (refs.current[index] = el)}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={`${score}, ${SCORE_LABELS[score]}`}
            tabIndex={index === focusIndex ? 0 : -1}
            onClick={() => onChange(score)}
            onKeyDown={(event) => handleKey(event, index)}
            style={{
              borderColor: scoreColor(score),
              background: checked ? scoreColor(score) : value ? "var(--color-paper)" : scoreTint(score),
              color: checked ? scoreInk(score) : "var(--color-ink)",
            }}
            className={`flex min-h-16 min-w-0 flex-col items-center justify-center rounded-2xl border-2 px-0.5 transition-transform active:scale-95 ${
              checked ? "shadow-md" : value ? "opacity-60 hover:opacity-100" : ""
            }`}
          >
            <span className="font-display text-xl leading-none">{score}</span>
            <span className="mt-1 max-w-full truncate text-[0.62rem] leading-none sm:text-xs">{SCORE_LABELS[score]}</span>
          </button>
        );
      })}
    </div>
  );
}
