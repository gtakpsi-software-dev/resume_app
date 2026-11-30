import { formatScore } from "@/lib/feedbackFormat";
import { scoreColor, scoreInk } from "@/lib/score";

export default function ScorePill({ letter, label, value }) {
  const ready = typeof value === "number";
  return (
    <span
      title={`${label}: ${ready ? formatScore(value) : "not enough 1:1s"}`}
      className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[0.68rem] leading-none"
      style={ready ? { background: scoreColor(value), color: scoreInk(value) } : { background: "var(--color-mist)", color: "var(--color-muted)" }}
    >
      <span className="opacity-80">{letter}</span>
      <span className="font-semibold">{formatScore(value)}</span>
    </span>
  );
}
