"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { lineageAPI } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";

const HEADING = "mb-2 font-display text-xs uppercase tracking-[0.2em] text-muted";
const LABELS = ["Big", "Grandbig", "Great-grandbig"];

const treeHref = (key, open) => `/brothers/tree?focus=${encodeURIComponent(key)}${open ? "&open=1" : ""}`;

function Person({ person, onOpen }) {
  const name = person.name || "Former member";
  const former = person.type === "former";
  return (
    <button
      type="button"
      onClick={() => onOpen(person)}
      className={`hit rounded-full border px-3 py-1 text-sm transition-colors hover:border-navy max-sm:min-h-11 ${
        former ? "border-dashed border-[#b8b8b8] text-muted" : "border-line text-ink"
      }`}
    >
      {name}
      {person.type === "alum" && <span className="ml-1.5 text-xs text-muted">alum</span>}
      {person.type === "pledge" && <span className="ml-1.5 text-xs text-muted">pledge</span>}
    </button>
  );
}

export default function LineageSection({ kind, id, onOpen, showTreeLink = true }) {
  const { hasFeature, user } = useAuth();
  const router = useRouter();
  const enabled = hasFeature("familyTree") && user?.role !== "pledge";
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!enabled || !kind || !id) return undefined;
    let cancelled = false;
    lineageAPI
      .person(kind, id)
      .then(({ data: res }) => !cancelled && setData(res.data))
      .catch(() => !cancelled && setData(null));
    return () => {
      cancelled = true;
    };
  }, [enabled, kind, id]);

  if (!enabled || !data) return null;
  const open = onOpen || ((person) => router.push(treeHref(person.key, true)));
  const hasLine = data.ancestors.length || data.littles.length;

  return (
    <div className="space-y-3">
      <p className={HEADING}>Lineage</p>
      {data.family && (
        <p className="text-sm text-ink">
          <span className="text-muted">Family</span> {data.family}
        </p>
      )}
      {data.ancestors.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
          {data.ancestors.map((person, i) => (
            <span key={person.key} className="flex items-center gap-2">
              <span className="text-xs text-muted">{LABELS[i]}</span>
              <Person person={person} onOpen={open} />
            </span>
          ))}
        </div>
      )}
      {data.littles.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">{data.littles.length === 1 ? "Little" : "Littles"}</span>
          {data.littles.map((person) => (
            <Person key={person.key} person={person} onOpen={open} />
          ))}
        </div>
      )}
      {!hasLine && <p className="text-sm text-muted">No big or littles on file yet.</p>}
      {showTreeLink && (
        <Link href={treeHref(data.person.key)} className="hit inline-block text-xs text-navy underline underline-offset-4">
          View in family tree
        </Link>
      )}
    </div>
  );
}
