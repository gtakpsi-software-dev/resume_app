import { SCORE_LABELS } from "@/lib/feedbackRubric";
import { formatScore } from "@/lib/feedbackFormat";
import { scoreColor, scoreLevel } from "@/lib/score";

const SIZES = {
  sm: { width: 96, stroke: 9, text: "text-lg" },
  md: { width: 132, stroke: 12, text: "text-3xl" },
};

export default function ScoreGauge({ value, label, size = "md", caption }) {
  const { width, stroke, text } = SIZES[size] || SIZES.md;
  const radius = (width - stroke) / 2;
  const height = radius + stroke / 2 + 2;
  const cx = width / 2;
  const cy = radius + stroke / 2;
  const arc = `M ${stroke / 2} ${cy} A ${radius} ${radius} 0 0 1 ${width - stroke / 2} ${cy}`;
  const length = Math.PI * radius;
  const ready = typeof value === "number";
  const fraction = ready ? Math.min(1, Math.max(0, (value - 1) / 4)) : 0;
  const level = scoreLevel(value);
  return (
    <figure className="flex min-w-0 flex-col items-center text-center" aria-label={`${label}: ${ready ? `${formatScore(value)} out of 5, ${SCORE_LABELS[level]}` : "not enough 1:1s yet"}`}>
      <div className="relative w-full" style={{ maxWidth: width, aspectRatio: `${width} / ${height}` }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <path d={arc} fill="none" stroke="var(--color-line)" strokeWidth={stroke} strokeLinecap="round" />
          {ready && (
            <path
              d={arc}
              fill="none"
              stroke={scoreColor(value)}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${Math.max(0.01, fraction * length)} ${length}`}
            />
          )}
        </svg>
        <span className={`absolute inset-x-0 bottom-0 font-display leading-none ${text} ${ready ? "text-ink" : "text-line"}`}>
          {formatScore(value)}
        </span>
      </div>
      <figcaption className="mt-2">
        <span className="block font-display text-xs uppercase tracking-[0.18em] text-ink">{label}</span>
        <span className="block text-[0.7rem] text-muted">{caption ?? (ready ? SCORE_LABELS[level] : "Needs 3 1:1s")}</span>
      </figcaption>
    </figure>
  );
}
