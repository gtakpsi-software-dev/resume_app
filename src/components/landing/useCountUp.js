"use client";

import { useEffect, useState } from "react";

const DURATION_MS = 1600;

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function useCountUp(target, { from = 0, delay = 900 } = {}) {
  const [value, setValue] = useState(from);

  useEffect(() => {
    if (target == null) return undefined;
    if (prefersReducedMotion()) {
      setValue(target);
      return undefined;
    }
    let frame;
    const start = performance.now() + delay;
    const step = (now) => {
      const progress = Math.min(1, Math.max(0, (now - start) / DURATION_MS));
      setValue(Math.round(from + (target - from) * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, from, delay]);

  return value;
}
