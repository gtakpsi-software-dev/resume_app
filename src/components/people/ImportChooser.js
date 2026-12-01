"use client";

import { ArrowRightIcon } from "@heroicons/react/24/outline";

const CHOICES = [
  {
    key: "import",
    title: "New pledge class",
    text: "Names and emails for this semester's pledges, so they can sign up.",
  },
  {
    key: "directory",
    title: "Brotherhood directory",
    text: "The full directory sheet export for brothers: status, contact info and more.",
  },
];

export default function ImportChooser({ onPick }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {CHOICES.map(({ key, title, text }) => (
        <button
          key={key}
          type="button"
          onClick={() => onPick(key)}
          className="group flex min-h-28 flex-col items-start justify-between gap-3 rounded-2xl border border-line p-5 text-left transition-colors hover:border-navy"
        >
          <span>
            <span className="block font-display uppercase tracking-[0.12em] text-ink">{title}</span>
            <span className="mt-1 block text-sm text-muted">{text}</span>
          </span>
          <ArrowRightIcon className="h-4 w-4 text-navy transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
