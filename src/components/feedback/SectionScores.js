"use client";

import { useState } from "react";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { SECTIONS, SCORE_LABELS } from "@/lib/feedbackRubric";
import { formatScore } from "@/lib/feedbackFormat";
import { scoreColor, scoreLevel } from "@/lib/score";
import ScoreGauge from "./score/ScoreGauge";
import ScoreTrend from "./score/ScoreTrend";

function MetricBar({ label, value }) {
  const ready = typeof value === "number";
  return (
    <li className="space-y-1">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink-soft">{label}</span>
        <span className="shrink-0 text-ink">
          {formatScore(value)}
          {ready && <span className="ml-1 text-xs text-muted">{SCORE_LABELS[scoreLevel(value)]}</span>}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-mist" aria-hidden="true">
        <div className="h-full rounded-full" style={{ width: ready ? `${(value / 5) * 100}%` : 0, background: scoreColor(value) }} />
      </div>
    </li>
  );
}

function SectionCard({ section, data, trend }) {
  const [open, setOpen] = useState(false);
  const ready = typeof data?.avg === "number";
  const panelId = `breakdown-${section.key}`;
  const points = (trend || []).map((t) => ({ label: t.label, value: t[section.key] }));
  return (
    <div className="flex flex-col items-center rounded-[30px] border border-line bg-paper p-6">
      <ScoreGauge value={data?.avg ?? null} label={section.label} caption={ready ? undefined : `Needs 3 networking 1:1s${data?.n ? ` (${data.n})` : ""}`} />
      {trend && (
        <div className="mt-4 flex flex-col items-center gap-1">
          <ScoreTrend points={points} label={section.label} />
        </div>
      )}
      {ready && (
        <>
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
            <ul id={panelId} className="mt-4 w-full space-y-3">
              {section.metrics.map((metric) => (
                <MetricBar key={metric.key} label={metric.label} value={data.metrics?.[metric.key] ?? null} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export default function SectionScores({ scores, trend }) {
  return (
    <div className="grid items-start gap-4 md:grid-cols-3">
      {SECTIONS.map((section) => (
        <SectionCard key={section.key} section={section} data={scores?.[section.key]} trend={trend} />
      ))}
    </div>
  );
}
