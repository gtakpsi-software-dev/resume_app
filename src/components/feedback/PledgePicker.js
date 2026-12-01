"use client";

import { useMemo, useState } from "react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import Avatar from "@/components/ui/Avatar";
import EmptyState from "@/components/ui/EmptyState";

const fold = (value) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default function PledgePicker({ pledges, selectedId, onSelect }) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = fold(query.trim());
    return q ? pledges.filter((p) => fold(p.name).includes(q)) : pledges;
  }, [pledges, query]);

  if (!pledges.length) {
    return <EmptyState title="No pledges yet" description="Active pledges show up here once an admin adds them on the People page." />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-full border border-line bg-paper px-5 focus-within:border-ink">
        <MagnifyingGlassIcon className="h-5 w-5 shrink-0 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search pledges"
          aria-label="Search pledges"
          className="min-w-0 flex-1 bg-transparent py-3.5 text-base placeholder:text-muted/70 focus:outline-none"
        />
      </div>
      {shown.length === 0 ? (
        <p className="px-1 text-sm text-muted">No pledge matches “{query}”.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {shown.map((pledge) => {
            const selected = pledge.id === selectedId;
            return (
              <li key={pledge.id}>
                <button
                  type="button"
                  onClick={() => onSelect(pledge)}
                  aria-pressed={selected}
                  className={`flex w-full flex-col items-center gap-2 rounded-[24px] border p-4 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                    selected ? "border-navy bg-navy text-paper" : "border-line bg-paper hover:border-navy"
                  }`}
                >
                  <Avatar name={pledge.name} photoUrl={pledge.photoUrl} size="lg" tone={selected ? "paper" : "ink"} />
                  <span className="w-full truncate font-display text-sm uppercase tracking-[0.08em]">{pledge.name}</span>
                  {pledge.pledgeClass && <span className={`text-xs ${selected ? "text-paper/85" : "text-muted"}`}>{pledge.pledgeClass}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
