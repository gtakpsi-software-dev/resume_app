"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { StarIcon as StarSolid } from "@heroicons/react/24/solid";
import { feedbackAPI, resumeAPI } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import ResumeCard from "@/components/resume/ResumeCard";
import FilterMenu from "@/components/search/FilterMenu";
import Button from "@/components/ui/Button";
import { PillSelect } from "@/components/ui/Field";
import EmptyState from "@/components/ui/EmptyState";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

const MAJOR = { key: "major", label: "Major", facet: "majors" };
const PLEDGE_CLASS = { key: "pledgeClass", label: "PC", facet: "pledgeClasses" };
const GRAD_CLASS = { key: "graduationYear", label: "Class", facet: "graduationYears" };

const GROUPS = {
  brothers: {
    title: "Brothers",
    filters: [MAJOR, PLEDGE_CLASS, GRAD_CLASS],
    empty: "No brother resumes yet",
    emptyHint: "Brothers add theirs from their profile.",
  },
  pledges: {
    title: "Pledges",
    filters: [MAJOR],
    empty: "No pledge resumes yet",
    emptyHint: "Pledges add theirs from their profile, or an admin can upload them from People.",
  },
};

const PAGE_SIZE = 24;

const SORTS = ["name", "pc", "graduation"];
const sortValue = (sort, q, canSuggest) => {
  const named = sort === "class" ? "graduation" : sort;
  if (SORTS.includes(named) || (named === "relevance" && q) || (named === "suggested" && canSuggest)) return named;
  if (q) return "relevance";
  return canSuggest ? "suggested" : "name";
};

const QUERY_KEYS = ["q", "sort"];
const serverSort = (params) => (params.get("sort") === "suggested" ? "" : params.get("sort"));

const suggestedRank = (resume, starIds, metIds) => {
  const owner = String(resume.ownerId || "");
  if (starIds.has(owner)) return 0;
  return metIds.has(owner) ? 2 : 1;
};

const searchParams = (params, group) => {
  const keys = [...QUERY_KEYS, ...GROUPS[group].filters.map(({ key }) => key)];
  const values = Object.fromEntries(keys.filter((key) => params.get(key)).map((key) => [key, params.get(key)]));
  const sort = serverSort(params);
  return { ...values, ...(sort ? { sort } : { sort: undefined }), group };
};
const emptyFacets = { majors: [], graduationYears: [], pledgeClasses: [] };

function Directory({ group }) {
  const config = GROUPS[group];
  const { filters } = config;
  const { isBrother, user } = useAuth();
  const canLogOneOnOne = group === "pledges" && isBrother;
  const canStar = group === "brothers" && user?.role === "pledge";
  const showMet = canLogOneOnOne || canStar;
  const [metIds, setMetIds] = useState(() => new Set());
  const [starIds, setStarIds] = useState(() => new Set());
  const [starBusy, setStarBusy] = useState(() => new Set());
  const [starError, setStarError] = useState("");

  useEffect(() => {
    if (!canStar) return undefined;
    let cancelled = false;
    feedbackAPI
      .stars()
      .then(({ data }) => !cancelled && setStarIds(new Set(data.data?.ids || [])))
      .catch(() => !cancelled && setStarError("Couldn't load your stars."));
    return () => {
      cancelled = true;
    };
  }, [canStar]);

  const toggleStar = async (ownerId) => {
    const id = String(ownerId);
    const wasStarred = starIds.has(id);
    const flip = (on) =>
      setStarIds((prev) => {
        const next = new Set(prev);
        if (on) next.add(id);
        else next.delete(id);
        return next;
      });
    setStarError("");
    setStarBusy((prev) => new Set(prev).add(id));
    flip(!wasStarred);
    try {
      await (wasStarred ? feedbackAPI.unstar(id) : feedbackAPI.star(id));
    } catch (err) {
      flip(wasStarred);
      setStarError(err.response?.data?.message || "Couldn't save that star. Try again.");
    } finally {
      setStarBusy((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  useEffect(() => {
    if (!showMet) return undefined;
    let cancelled = false;
    feedbackAPI
      .met()
      .then(({ data }) => !cancelled && setMetIds(new Set(data.data?.ids || [])))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showMet]);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const q = params.get("q") || "";
  const sort = params.get("sort") || "";
  const starredOnly = canStar && params.get("starred") === "1";
  const activeSort = sortValue(sort, q, canStar);
  const selected = useMemo(
    () => Object.fromEntries(filters.map(({ key }) => [key, params.get(key)?.split(",").filter(Boolean) || []])),
    [params, filters]
  );

  const [input, setInput] = useState(q);
  const [resumes, setResumes] = useState([]);
  const [facets, setFacets] = useState(emptyFacets);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => {
      const str = Array.isArray(value) ? value.join(",") : value;
      if (str) next.set(key, str);
      else next.delete(key);
    });
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => setInput(q), [q]);

  useEffect(() => {
    if (input.trim() === q) return;
    const timer = setTimeout(() => update({ q: input.trim() }), 350);
    return () => clearTimeout(timer);
  });

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    resumeAPI
      .search(searchParams(params, group), { signal: controller.signal })
      .then(({ data }) => {
        setResumes(data.data || []);
        setFacets({ ...emptyFacets, ...data.facets });
        setVisible(PAGE_SIZE);
        setLoading(false);
      })
      .catch((err) => {
        if (err.code === "ERR_CANCELED") return;
        setError(err.response?.data?.message || "Could not load resumes. Try again.");
        setResumes([]);
        setLoading(false);
      });
    return () => controller.abort();
  }, [params, group]);

  const active = filters.flatMap(({ key }) => selected[key].map((value) => ({ key, value })));
  const hasFilters = active.length > 0 || starredOnly;
  const clearAll = () => update({ ...Object.fromEntries(filters.map(({ key }) => [key, ""])), starred: "" });

  const shown = useMemo(() => {
    const list = starredOnly ? resumes.filter((r) => starIds.has(String(r.ownerId || ""))) : resumes;
    if (activeSort !== "suggested") return list;
    return list
      .map((resume, index) => ({ resume, index, rank: suggestedRank(resume, starIds, metIds) }))
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map(({ resume }) => resume);
  }, [resumes, starredOnly, activeSort, starIds, metIds]);

  return (
    <>
      <section className="bg-navy text-paper">
        <div className="mx-auto max-w-6xl px-5 pb-5 pt-5 sm:px-8 sm:pb-8 sm:pt-10">
          <h1 className="font-display text-xl uppercase tracking-[0.12em] sm:text-3xl">{config.title}</h1>
          <div className="mt-4 flex sm:mt-6 items-center gap-3 rounded-full bg-paper px-5 text-ink">
            <MagnifyingGlassIcon className="h-5 w-5 shrink-0 text-muted" />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Name, major, or what they do"
              aria-label={`Search ${config.title.toLowerCase()}`}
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

      <div className="sticky top-header z-30 border-b border-line bg-paper">
        <div className="no-scrollbar mx-auto flex max-w-6xl items-center gap-2 overflow-x-auto px-5 py-2.5 sm:overflow-visible sm:px-8 sm:py-3">
          {filters.map(({ key, label, facet }) => (
            <FilterMenu
              key={key}
              label={label}
              options={facets[facet] || []}
              selected={selected[key]}
              onChange={(values) => update({ [key]: values })}
            />
          ))}

          {canStar && (
            <button
              type="button"
              aria-pressed={starredOnly}
              onClick={() => update({ starred: starredOnly ? "" : "1" })}
              className={`flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs uppercase tracking-[0.14em] transition-colors max-sm:min-h-11 ${
                starredOnly ? "border-navy bg-navy text-paper" : "border-line bg-paper text-ink hover:border-navy"
              }`}
            >
              <StarSolid className={`h-3.5 w-3.5 ${starredOnly ? "text-gold-bright" : "text-gold"}`} />
              Starred
            </button>
          )}

          <PillSelect
            value={activeSort}
            onChange={(e) => update({ sort: e.target.value })}
            aria-label="Sort"
            className="max-sm:order-first sm:ml-auto"
          >
            {q && <option value="relevance">Best match</option>}
            {canStar && <option value="suggested">Starred first</option>}
            <option value="name">Name (A–Z)</option>
            <option value="pc">Pledge class (newest)</option>
            <option value="graduation">Graduation (soonest)</option>
          </PillSelect>
        </div>
      </div>

      <section className="mx-auto w-full max-w-6xl flex-1 px-5 py-5 sm:px-8 sm:py-8">
        <div className="mb-5 flex min-h-7 flex-wrap items-center gap-2 text-sm">
          {!loading && !error && (
            <span className="mr-2 text-muted">
              {shown.length} {shown.length === 1 ? "resume" : "resumes"}
              {q && ` for “${q}”`}
            </span>
          )}
          {active.map(({ key, value }) => (
            <button
              key={`${key}-${value}`}
              type="button"
              onClick={() => update({ [key]: selected[key].filter((v) => v !== value) })}
              className="flex min-h-9 items-center gap-1 rounded-full border border-navy px-3 py-1 text-xs text-ink hover:bg-navy hover:text-paper"
            >
              {value}
              <XMarkIcon className="h-3.5 w-3.5" />
            </button>
          ))}
          {hasFilters && (
            <button type="button" onClick={clearAll} className="hit text-xs text-muted underline underline-offset-4 hover:text-ink">
              Clear all
            </button>
          )}
        </div>

        {starError && (
          <div className="mb-4">
            <Notice tone="error">{starError}</Notice>
          </div>
        )}
        {loading ? (
          <Spinner />
        ) : error ? (
          <Notice tone="error">{error}</Notice>
        ) : shown.length === 0 ? (
          <EmptyState
            title={starredOnly && !active.length && !q ? "No starred brothers yet" : q || hasFilters ? "No resumes found" : config.empty}
            description={
              starredOnly && !active.length && !q
                ? "Star brothers you'd like a 1:1 with and they'll show up here."
                : q
                  ? "Try fewer words, a company name, or describe the experience instead."
                  : hasFilters
                    ? "Try loosening your filters."
                    : config.emptyHint
            }
            action={hasFilters && <Button variant="outline" size="sm" onClick={clearAll}>Clear filters</Button>}
          />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {shown.slice(0, visible).map((resume) => (
                <ResumeCard
                  key={resume.id}
                  resume={resume}
                  logOneOnOne={canLogOneOnOne ? `/one-on-ones/new${resume.ownerId ? `?pledge=${resume.ownerId}` : ""}` : null}
                  met={showMet && Boolean(resume.ownerId) && metIds.has(String(resume.ownerId))}
                  star={
                    canStar && resume.ownerId
                      ? { starred: starIds.has(String(resume.ownerId)), busy: starBusy.has(String(resume.ownerId)), onToggle: () => toggleStar(resume.ownerId) }
                      : null
                  }
                  onDelete={(id) => setResumes((prev) => prev.filter((r) => r.id !== id))}
                />
              ))}
            </div>
            {visible < shown.length && (
              <div className="mt-10 text-center">
                <Button variant="outline" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                  Show more
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}

export default function ResumeDirectory({ group }) {
  return (
    <ProtectedRoute>
      <Suspense fallback={<Spinner />}>
        <Directory group={group} />
      </Suspense>
    </ProtectedRoute>
  );
}
