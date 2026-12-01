import { formatScore } from "@/lib/feedbackFormat";
import { scoreColor } from "@/lib/score";

const W = 136;
const H = 48;
const PAD_X = 8;
const TOP = 16;
const BOTTOM = 6;

const shortLabel = (label) => String(label || "").replace(/^Chapter\s+/i, "Ch. ");

export default function ScoreTrend({ points, label, selectedId }) {
  const scored = points.filter((p) => typeof p.value === "number");
  if (scored.length < 2) return <p className="text-[0.7rem] text-muted">Trend shows after 2 weeks of feedback</p>;
  const step = (W - PAD_X * 2) / (points.length - 1 || 1);
  const y = (v) => H - BOTTOM - ((v - 1) / 4) * (H - TOP - BOTTOM);
  const coords = points.map((p, i) => (typeof p.value === "number" ? { x: PAD_X + i * step, y: y(p.value), p } : null)).filter(Boolean);
  const path = coords.map(({ x, y: yy }, i) => `${i ? "L" : "M"}${x.toFixed(1)} ${yy.toFixed(1)}`).join(" ");
  const selected = coords.find(({ p }) => selectedId && String(p.id) === String(selectedId));
  const summary = scored.map((p) => `${p.label} ${formatScore(p.value)}`).join(", ");
  const labelX = selected ? Math.min(W - 14, Math.max(14, selected.x)) : 0;

  return (
    <figure className="flex flex-col items-start md:items-center">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} feedback by week: ${summary}${selected ? `. Showing ${selected.p.label}.` : ""}`}>
        {selected && (
          <>
            <line x1={selected.x} x2={selected.x} y1={TOP - 2} y2={H - 2} stroke="#003057" strokeOpacity="0.25" strokeDasharray="2 2" />
            <text x={labelX} y={10} textAnchor="middle" fontSize="10" fontWeight="600" fill="#003057">
              {shortLabel(selected.p.label)}
            </text>
          </>
        )}
        <path d={path} fill="none" stroke="#1c4a73" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" opacity="0.45" />
        {coords.map(({ x, y: yy, p }) => {
          const isSelected = selected && p === selected.p;
          return (
            <circle
              key={p.id || p.label}
              cx={x}
              cy={yy}
              r={isSelected ? 5.5 : 3}
              fill={scoreColor(p.value)}
              stroke={isSelected ? "#003057" : "var(--color-paper)"}
              strokeWidth={isSelected ? 2 : 1.5}
              opacity={selected && !isSelected ? 0.5 : 1}
            >
              <title>{`${p.label}: ${formatScore(p.value)}`}</title>
            </circle>
          );
        })}
      </svg>
      <figcaption className="text-[0.7rem] text-muted">Over time</figcaption>
    </figure>
  );
}
