"use client";

import useCountUp from "./useCountUp";

export default function Stat({ value, label, from = 0, plain = false }) {
  const shown = useCountUp(value, { from });
  return (
    <div className="flex-1">
      <p className="font-display text-2xl tabular-nums text-gold-light sm:text-3xl">{plain ? shown : shown.toLocaleString("en-US")}</p>
      <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-paper/60">{label}</p>
    </div>
  );
}
