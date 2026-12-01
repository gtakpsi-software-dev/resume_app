"use client";

import { useEffect, useRef } from "react";
import Button from "@/components/ui/Button";

const AHEAD = "600px 0px";

export default function LoadMore({ onLoad, loading = false, count, auto = true }) {
  const sentinel = useRef(null);
  const load = useRef(onLoad);

  useEffect(() => {
    load.current = onLoad;
  }, [onLoad]);

  useEffect(() => {
    const node = sentinel.current;
    if (!auto || loading || !node || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        load.current();
      },
      { rootMargin: AHEAD }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [auto, loading, count]);

  return (
    <div ref={sentinel} className="mt-10 text-center">
      <Button variant="outline" onClick={() => load.current()} disabled={loading}>
        {loading ? "Loading..." : "Show more"}
      </Button>
    </div>
  );
}
