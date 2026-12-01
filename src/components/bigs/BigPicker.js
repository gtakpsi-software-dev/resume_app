"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { bigsAPI } from "@/lib/api";
import { pledgeClassLabel } from "@/lib/pledgeClass";
import { Input } from "@/components/ui/Field";
import Button from "@/components/ui/Button";

const SEARCH_DELAY_MS = 250;

const describe = (person) => [person.detail, pledgeClassLabel(person.pledgeClass) && `PC ${pledgeClassLabel(person.pledgeClass)}`].filter(Boolean).join(" · ");

function NotListedForm({ onSubmit, onCancel, busy }) {
  const [name, setName] = useState("");
  const [pledgeClass, setPledgeClass] = useState("");
  const nameId = useId();
  const pcId = useId();
  return (
    <form
      className="space-y-3 rounded-2xl border border-line bg-mist p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSubmit({ name: name.trim(), ...(pledgeClass.trim() && { pledgeClass: pledgeClass.trim() }) });
      }}
    >
      <p className="text-sm text-ink-soft">Add someone who isn&apos;t in the app, like a former member. An admin checks it before it shows in the tree.</p>
      <div>
        <label htmlFor={nameId} className="mb-1.5 block text-sm text-ink-soft">Their name</label>
        <Input id={nameId} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" />
      </div>
      <div>
        <label htmlFor={pcId} className="mb-1.5 block text-sm text-ink-soft">Pledge class (optional)</label>
        <Input id={pcId} value={pledgeClass} onChange={(e) => setPledgeClass(e.target.value)} placeholder="Fall 2023" autoComplete="off" />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy || !name.trim()}>Use this name</Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export default function BigPicker({ onPick, onNotListed, allowNotListed = false, disabled = false, placeholder = "Search brothers and alumni", label = "Find their big" }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState(false);
  const inputId = useId();
  const latest = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return undefined;
    }
    const ticket = ++latest.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await bigsAPI.candidates(q);
        if (ticket === latest.current) setResults(data.data);
      } catch {
        if (ticket === latest.current) setResults([]);
      } finally {
        if (ticket === latest.current) setSearching(false);
      }
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const pick = (person) => {
    setQuery("");
    setResults([]);
    onPick(person);
  };

  if (adding) {
    return (
      <NotListedForm
        busy={disabled}
        onCancel={() => setAdding(false)}
        onSubmit={(details) => {
          setAdding(false);
          onNotListed(details);
        }}
      />
    );
  }

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="sr-only">{label}</label>
      <div className="flex items-center gap-2 rounded-full border border-line bg-paper px-4 focus-within:border-navy">
        <MagnifyingGlassIcon className="h-4 w-4 shrink-0 text-muted" />
        <input
          id={inputId}
          value={query}
          disabled={disabled}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="min-h-11 min-w-0 flex-1 bg-transparent text-base focus:outline-none sm:text-sm"
        />
      </div>
      {query.trim().length >= 2 && (
        <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-2xl border border-line bg-paper" role="listbox" aria-label="Matches">
          {results.map((person) => (
            <li key={`${person.kind}:${person.id}`}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => pick(person)}
                className="flex min-h-11 w-full flex-col items-start px-4 py-2.5 text-left hover:bg-mist"
              >
                <span className="text-sm text-ink">{person.name}</span>
                <span className="text-xs text-muted">{describe(person)}</span>
              </button>
            </li>
          ))}
          {!results.length && <li className="px-4 py-3 text-sm text-muted">{searching ? "Searching…" : "No matches."}</li>}
        </ul>
      )}
      {allowNotListed && (
        <button type="button" onClick={() => setAdding(true)} className="hit text-xs text-muted underline underline-offset-4 hover:text-ink">
          Not listed?
        </button>
      )}
    </div>
  );
}
