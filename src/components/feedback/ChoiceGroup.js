"use client";

import { useRef } from "react";

const MOVES = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export default function ChoiceGroup({ label, labelId, options, value, onChange, renderOption, className = "", optionClassName = "" }) {
  const refs = useRef([]);
  const selectedIndex = options.findIndex((o) => o.value === value);
  const focusIndex = selectedIndex === -1 ? 0 : selectedIndex;

  const handleKey = (event, index) => {
    const step = MOVES[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div role="radiogroup" aria-labelledby={labelId} aria-label={labelId ? undefined : label} className={`flex gap-2 ${className}`}>
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={String(option.value)}
            ref={(el) => (refs.current[index] = el)}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={option.ariaLabel}
            tabIndex={index === focusIndex ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKey(event, index)}
            className={`min-h-12 flex-1 rounded-2xl border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
              checked ? "border-navy bg-navy text-paper" : "border-line bg-paper text-ink-soft hover:border-navy hover:text-navy"
            } ${optionClassName}`}
          >
            {renderOption ? renderOption(option, checked) : option.label}
          </button>
        );
      })}
    </div>
  );
}
