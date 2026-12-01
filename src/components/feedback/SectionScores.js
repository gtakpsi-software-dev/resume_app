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

function SectionCard({ section, data, trend, selectedWeekId }) {
  const [open, setOpen] = useState(false);
  const ready = typeof data?.avg === "number";
  const panelId = `breakdown-${section.key}`;
  const points = (trend || []).map((t) => ({ id: t.weekId, label: t.label, value: t[section.key] }));
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-4 rounded-[26px] border border-line bg-paper p-4 md:flex md:flex-col md:items-center md:rounded-[30px] md:p-6">
      <ScoreGauge value={data?.avg ?? null} label={section.label} caption={ready ? undefined : `Needs 3 networking 1:1s${data?.n ? ` (${data.n})` : ""}`} />
      <div className="flex min-w-0 flex-col items-start gap-1 md:mt-4 md:items-center">
        {trend && <ScoreTrend points={points} label={section.label} selectedId={selectedWeekId} />}
        {ready && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={panelId}
            className="mt-1 flex min-h-11 items-center gap-1 rounded-full pr-2 text-sm text-ink-soft underline-offset-4 hover:text-ink hover:underline md:mt-0 md:min-h-0 md:pr-0 md:text-xs"
          >
            {open ? "Hide breakdown" : "See breakdown"}
            <ChevronDownIcon className={`h-4 w-4 transition-transform md:h-3.5 md:w-3.5 ${open ? "rotate-180" : ""}`} />
          </button>
        )}
      </div>
      {ready && open && (
        <ul id={panelId} className="col-span-2 mt-3 w-full space-y-3 md:mt-4">
          {section.metrics.map((metric) => (
            <MetricBar key={metric.key} label={metric.label} value={data.metrics?.[metric.key] ?? null} />
          ))}
        </ul>
      )}
    </div>
  );
}

export default function SectionScores({ scores, trend, selectedWeekId }) {
  return (
    <div className="grid items-start gap-3 md:grid-cols-3 md:gap-4">
      {SECTIONS.map((section) => (
        <SectionCard key={section.key} section={section} data={scores?.[section.key]} trend={trend} selectedWeekId={selectedWeekId} />
      ))}
    </div>
  );
}
