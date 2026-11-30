"use client";

import { useState } from "react";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { SECTIONS } from "@/lib/feedbackRubric";
import { formatScore } from "@/lib/feedbackFormat";
import { metricAvg } from "./progressBits";

function Bar({ value }) {
  const width = typeof value === "number" ? (value / 5) * 100 : 0;
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-mist" aria-hidden="true">
      <div className="h-full rounded-full bg-ink" style={{ width: `${width}%` }} />
    </div>
  );
}

function SectionCard({ section, data }) {
  const [open, setOpen] = useState(false);
  const avg = data?.avg;
  const ready = typeof avg === "number";
  const panelId = `breakdown-${section.key}`;
  return (
    <div className="rounded-[30px] border border-line bg-paper p-6">
      <p className="text-xs uppercase tracking-[0.2em] text-muted">{section.label}</p>
      {ready ? (
        <>
          <p className="mt-2 font-display text-4xl text-ink">
            {formatScore(avg)}
            <span className="ml-1 text-base text-muted">/ 5</span>
          </p>
          <p className="mt-1 text-xs text-muted">From {data.n} networking 1:1s</p>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={panelId}
            className="mt-4 flex items-center gap-1 text-xs text-ink-soft underline-offset-4 hover:text-ink hover:underline"
          >
            {open ? "Hide breakdown" : "See breakdown"}
            <ChevronDownIcon className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <ul id={panelId} className="mt-4 space-y-3">
              {section.metrics.map((metric) => {
                const value = metricAvg(data.metrics?.[metric.key]);
                return (
                  <li key={metric.key} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-ink-soft">{metric.label}</span>
                      <span className="text-ink">{formatScore(value)}</span>
                    </div>
                    <Bar value={value} />
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <>
          <p className="mt-2 font-display text-4xl text-line">—</p>
          <p className="mt-1 text-xs text-muted">Needs 3 networking 1:1s{data?.n ? ` (${data.n} so far)` : ""}</p>
        </>
      )}
    </div>
  );
}

export default function SectionAverages({ averages }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {SECTIONS.map((section) => (
        <SectionCard key={section.key} section={section} data={averages?.[section.key]} />
      ))}
    </div>
  );
}
