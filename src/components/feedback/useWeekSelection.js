"use client";

import { useEffect, useMemo, useState } from "react";

const sameId = (a, b) => String(a) === String(b);

const defaultWeek = (weeks, currentId) =>
  weeks.find((w) => sameId(w.id, currentId)) || [...weeks].reverse().find((w) => w.closed) || weeks[0] || null;

export default function useWeekSelection(data) {
  const weeks = useMemo(() => data?.weeks || [], [data]);
  const currentId = data?.currentWeekId || null;
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    setSelectedId((prev) => (prev && weeks.some((w) => sameId(w.id, prev)) ? prev : defaultWeek(weeks, currentId)?.id || null));
  }, [weeks, currentId]);

  const week = weeks.find((w) => sameId(w.id, selectedId)) || defaultWeek(weeks, currentId);
  return { weeks, week, currentId, select: setSelectedId };
}
