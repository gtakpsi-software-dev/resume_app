import { formatScore } from "@/lib/feedbackFormat";
import { scoreColor } from "@/lib/score";

const W = 120;
const H = 32;
const PAD = 4;

export default function ScoreTrend({ points, label }) {
  const scored = points.filter((p) => typeof p.value === "number");
  if (scored.length < 2) return <p className="text-[0.7rem] text-muted">Trend shows after 2 scored weeks</p>;
  const step = (W - PAD * 2) / (points.length - 1 || 1);
  const y = (v) => H - PAD - ((v - 1) / 4) * (H - PAD * 2);
  const coords = points.map((p, i) => (typeof p.value === "number" ? [PAD + i * step, y(p.value), p] : null)).filter(Boolean);
  const path = coords.map(([x, yy], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${yy.toFixed(1)}`).join(" ");
  const summary = scored.map((p) => `${p.label} ${formatScore(p.value)}`).join(", ");
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} by week: ${summary}`}>
      <path d={path} fill="none" stroke="#1c4a73" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" opacity="0.6" />
      {coords.map(([x, yy, p]) => (
        <circle key={p.label} cx={x} cy={yy} r="3.5" fill={scoreColor(p.value)} stroke="var(--color-paper)" strokeWidth="1.5">
          <title>{`${p.label}: ${formatScore(p.value)}`}</title>
        </circle>
      ))}
    </svg>
  );
}
