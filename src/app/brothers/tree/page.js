"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { lineageAPI, resumeAPI } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import FamilyTree from "@/components/tree/FamilyTree";
import PersonSheet from "@/components/tree/PersonSheet";
import { STYLES } from "@/components/tree/TreeNode";
import { lineOf } from "@/lib/treeLayout";

const VIEWS = [
  { key: "full", label: "Full family" },
  { key: "active", label: "Active only" },
  { key: "mine", label: "My line" },
];

const LEGEND = [
  ["Brother", STYLES.brother.box],
  ["Pledge", STYLES.pledge.box],
  ["Alum", STYLES.alum.box],
  ["Former member", STYLES.former.box],
];

function Legend({ className = "" }) {
  return (
    <div className={`items-center text-xs text-muted ${className}`}>
      {LEGEND.map(([label, style]) => (
        <span key={label} className="flex items-center gap-1.5">
          <span className={`inline-block h-3 w-3 rounded border-[1.5px] ${style}`} />
          {label}
        </span>
      ))}
    </div>
  );
}

const SEARCH_DELAY_MS = 250;
const TYPE_ORDER = { brother: 0, pledge: 1, alum: 2, former: 3 };

const searchTree = (nodes, q) => {
  const term = q.trim().toLowerCase();
  if (term.length < 2) return { people: [], family: null };
  const people = nodes
    .filter((n) => [n.name, n.altName].some((v) => v && v.toLowerCase().includes(term)))
    .sort((a, b) => TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || String(a.name).localeCompare(String(b.name)));
  const families = [...new Set(nodes.map((n) => n.family).filter(Boolean))];
  const family = families.find((f) => f.toLowerCase() === term) || families.find((f) => f.toLowerCase().includes(term)) || null;
  return { people, family };
};

function TreePage() {
  const { hasFeature } = useAuth();
  const enabled = hasFeature("familyTree");
  const params = useSearchParams();
  const tree = useRef(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("full");
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [person, setPerson] = useState(null);
  const handled = useRef(false);
  const directory = useRef(new Map());
  const focus = params.get("focus");

  useEffect(() => {
    if (!enabled) return;
    lineageAPI
      .tree()
      .then(({ data: res }) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load the family tree."));
  }, [enabled]);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(input), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [input]);

  const nodes = useMemo(() => data?.nodes || [], [data]);
  const byKey = useMemo(() => new Map(nodes.map((n) => [n.key, n])), [nodes]);
  const result = useMemo(() => searchTree(nodes, query), [nodes, query]);
  const matches = useMemo(() => {
    if (result.people.length) return new Set(result.people.map((n) => n.key));
    if (result.family) return new Set(nodes.filter((n) => n.family === result.family).map((n) => n.key));
    return null;
  }, [result, nodes]);

  useEffect(() => {
    if (!tree.current || query.trim().length < 2) return;
    const exactFamily = result.family && result.family.toLowerCase() === query.trim().toLowerCase();
    if (exactFamily || !result.people.length) {
      if (result.family) tree.current.focusFamily(result.family);
      return;
    }
    tree.current.focusKeys(result.people.map((n) => n.key));
  }, [result, query]);

  useEffect(() => {
    if (!data || handled.current) return;
    handled.current = true;
    if (focus && params.get("open") === "1" && byKey.has(focus)) setPerson(byKey.get(focus));
  }, [data, focus, params, byKey]);

  const loadEntry = useCallback((node) => {
    const group = node.type === "pledge" ? "pledges" : "brothers";
    if (!directory.current.has(group)) {
      const request = resumeAPI
        .search({ group })
        .then(({ data: res }) => new Map(res.data.filter((r) => r.ownerId).map((r) => [r.ownerId, r])))
        .catch((err) => {
          directory.current.delete(group);
          throw err;
        });
      directory.current.set(group, request);
    }
    return directory.current.get(group).then((entries) => entries.get(node.id) || null);
  }, []);

  const searching = query.trim().length >= 2;
  const summary = result.people.length
    ? `${result.people.length} ${result.people.length === 1 ? "person" : "people"} match`
    : result.family
      ? `Showing the ${result.family} family`
      : "No one in the tree matches that.";

  const pickView = (next) => {
    setView(next);
    if (next === "mine" && data?.me) tree.current?.focusKeys([...lineOf(data.me, nodes)]);
  };

  const openPerson = useCallback((node) => setPerson(byKey.get(node.key) || node), [byKey]);

  const showPerson = (node) => {
    setPerson(null);
    tree.current?.focusKey(node.key);
  };

  if (!enabled) {
    return (
      <div className="mx-auto w-full max-w-2xl flex-1 px-5 py-16 sm:px-8">
        <EmptyState
          title="Family tree is off"
          description="The family tree isn't turned on for you yet."
          action={<Button href="/brothers" variant="outline">Browse brothers</Button>}
        />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-var(--header-h)-var(--tabbar-h)-env(safe-area-inset-bottom))] min-h-[560px] flex-col">
      <section className="shrink-0 bg-navy text-paper">
        <div className="mx-auto max-w-7xl px-5 pb-5 pt-5 sm:px-8 sm:pb-8 sm:pt-10">
          <div className="flex items-center justify-between gap-4">
            <h1 className="font-display text-xl uppercase tracking-[0.12em] sm:text-3xl">Family tree</h1>
            <Button href="/brothers" variant="light" size="sm">Directory</Button>
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-full bg-paper px-5 text-ink ring-gold-bright/60 focus-within:ring-2 sm:mt-6">
            <MagnifyingGlassIcon className="h-5 w-5 shrink-0 text-muted" />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="A name or a family, like Southern Peach"
              aria-label="Search the family tree"
              className="min-w-0 flex-1 bg-transparent py-3 text-base placeholder:text-muted/70 focus:outline-none sm:py-4"
            />
            {input && (
              <button type="button" onClick={() => setInput("")} aria-label="Clear search" className="-mr-3 flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-ink">
                <XMarkIcon className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="shrink-0 border-b border-line bg-paper">
        <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-5 py-2.5 sm:px-8 sm:py-3">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => pickView(v.key)}
              disabled={v.key === "mine" && !data?.me}
              className={`min-h-11 shrink-0 rounded-full border px-4 py-2 text-xs transition-colors sm:min-h-0 ${
                view === v.key ? "border-navy bg-navy text-paper" : "border-line text-ink-soft hover:border-navy hover:text-ink disabled:opacity-40"
              }`}
            >
              {v.label}
            </button>
          ))}
          <Legend className="ml-auto hidden shrink-0 gap-4 md:flex" />
        </div>
        <Legend className="flex gap-3 px-5 pb-2.5 md:hidden" />
      </div>

      <section className="relative min-h-0 w-full flex-1">
        {error ? (
          <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
            <Notice tone="error">{error}</Notice>
          </div>
        ) : !data ? (
          <Spinner />
        ) : (
          <>
            <FamilyTree ref={tree} nodes={nodes} view={view} me={data.me} start={focus} matches={matches} onOpen={openPerson} />
            {searching && (
              <p className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-full bg-navy px-4 py-1.5 text-xs text-paper shadow-md" aria-live="polite">
                {summary}
              </p>
            )}
          </>
        )}
      </section>

      {person && <PersonSheet person={person} loadEntry={loadEntry} onClose={() => setPerson(null)} onOpen={openPerson} onShow={showPerson} />}
    </div>
  );
}

export default function FamilyTreePage() {
  return (
    <ProtectedRoute role="brother">
      <Suspense fallback={<Spinner />}>
        <TreePage />
      </Suspense>
    </ProtectedRoute>
  );
}
