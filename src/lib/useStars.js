"use client";

import { useCallback, useEffect, useState } from "react";
import { starAPI } from "@/lib/api";

const withId = (set, id, on) => {
  const next = new Set(set);
  if (on) next.add(id);
  else next.delete(id);
  return next;
};

export default function useStars(kind, enabled) {
  const [ids, setIds] = useState(() => new Set());
  const [busy, setBusy] = useState(() => new Set());
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    starAPI
      .list(kind)
      .then(({ data }) => !cancelled && setIds(new Set(data.data?.ids || [])))
      .catch(() => !cancelled && setError("Couldn't load your stars."))
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [kind, enabled]);

  const toggle = useCallback(
    async (rawId) => {
      const id = String(rawId);
      const wasStarred = ids.has(id);
      setError("");
      setBusy((prev) => withId(prev, id, true));
      setIds((prev) => withId(prev, id, !wasStarred));
      try {
        await (wasStarred ? starAPI.remove(kind, id) : starAPI.add(kind, id));
      } catch (err) {
        setIds((prev) => withId(prev, id, wasStarred));
        setError(err.response?.data?.message || "Couldn't save that star. Try again.");
      } finally {
        setBusy((prev) => withId(prev, id, false));
      }
    },
    [ids, kind]
  );

  const starFor = useCallback(
    (rawId) => {
      const id = String(rawId);
      return { starred: ids.has(id), busy: busy.has(id), onToggle: () => toggle(id) };
    },
    [ids, busy, toggle]
  );

  return { ids, loaded, starFor, error, clearError: () => setError("") };
}
