"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { feedbackAPI, resumeAPI } from "@/lib/api";
import { shuffleKey, useShuffleSeed } from "@/lib/shuffle";
import { useAuth } from "@/lib/AuthContext";
import useStars from "@/lib/useStars";
import ProtectedRoute from "@/components/ProtectedRoute";
import ResumeCard from "@/components/resume/ResumeCard";
import { StarredFilter } from "@/components/ui/StarToggle";
import CardSection from "@/components/ui/CardSection";
import FilterMenu from "@/components/search/FilterMenu";
import Button from "@/components/ui/Button";
import LoadMore from "@/components/ui/LoadMore";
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
    noun: ["brother", "brothers"],
    empty: "No brothers yet",
    emptyHint: "An admin adds brothers by importing the chapter directory on People.",
    pledgeTitle: "Brothers open to 1:1s",
    pledgeEmpty: "No brothers have opened up for 1:1s yet",
    pledgeHint: "Brothers turn this on from their profile each semester. Check back soon.",
  },
  pledges: {
    title: "Pledges",
    filters: [MAJOR],
    noun: ["pledge", "pledges"],
    empty: "No pledges yet",
    emptyHint: "An admin adds pledges from People.",
  },
};

const PAGE_SIZE = 24;

const SORTS = ["name", "pc", "graduation"];
const CLIENT_SORTS = ["suggested", "shuffle"];
const sortValue = (sort, q, canSuggest, canShuffle) => {
  const named = sort === "class" ? "graduation" : sort;
  if (SORTS.includes(named) || (named === "relevance" && q)) return named;
  if ((named === "suggested" && canSuggest) || (named === "shuffle" && canShuffle)) return named;
  if (q) return "relevance";
  if (canSuggest) return "suggested";
  return canShuffle ? "shuffle" : "name";
};

const QUERY_KEYS = ["q", "sort"];
const serverSort = (params) => (CLIENT_SORTS.includes(params.get("sort")) ? "" : params.get("sort"));

const suggestedRank = (resume, starIds, metIds) => {
  const owner = String(resume.ownerId || "");
  if (starIds.has(owner)) return 0;
  return metIds.has(owner) ? 2 : 1;
};

const SECTIONS = ["Starred", "Brothers", "Already met"];

const withoutResume = (entry) => ({
  ...entry,
  id: `member-${entry.ownerId}`,
  resumeId: null,
  pdfUrl: null,
  signedPdfUrl: null,
  companies: [],
  keywords: [],
});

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
  const { isBrother, user, hasFeature } = useAuth();
  const showTree = group === "brothers" && isBrother && hasFeature("familyTree");
  const canLogOneOnOne = group === "pledges" && isBrother;
  const canStar = group === "brothers" && user?.role === "pledge";
  const canShuffle = group === "brothers";
  const [seed, reshuffle] = useShuffleSeed(`directory-${group}`);
  const pledgeView = canStar;
  const title = pledgeView ? config.pledgeTitle : config.title;
  const showMet = canLogOneOnOne || canStar;
  const [metIds, setMetIds] = useState(() => new Set());
  const { ids: starIds, loaded: starsLoaded, starFor, error: starError } = useStars("brother", canStar);
  const starsRef = useRef(starIds);
  const [layoutStars, setLayoutStars] = useState(() => new Set());

  useEffect(() => {
    starsRef.current = starIds;
  }, [starIds]);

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
  const activeSort = sortValue(sort, q, canStar, canShuffle);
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

  const searchKey = JSON.stringify(searchParams(params, group));

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    resumeAPI
      .search(JSON.parse(searchKey), { signal: controller.signal })
      .then(({ data }) => {
        setResumes(data.data || []);
        setFacets({ ...emptyFacets, ...data.facets });
        setVisible(PAGE_SIZE);
        setLoading(false);
      })
      .catch((err) => {
        if (err.code === "ERR_CANCELED") return;
        setError(err.response?.data?.message || "Could not load the directory. Try again.");
        setResumes([]);
        setLoading(false);
      });
    return () => controller.abort();
  }, [searchKey]);

  const active = filters.flatMap(({ key }) => selected[key].map((value) => ({ key, value })));
  const hasFilters = active.length > 0 || starredOnly;
  const clearAll = () => update({ ...Object.fromEntries(filters.map(({ key }) => [key, ""])), starred: "" });

  useEffect(() => {
    setLayoutStars(new Set(starsRef.current));
  }, [resumes, starredOnly, activeSort, starsLoaded]);

  const ranked = useMemo(() => {
    const shuffled = canShuffle && !q;
    const list = resumes.map((resume, index) => ({
      resume,
      index,
      rank: suggestedRank(resume, layoutStars, metIds),
      key: shuffled ? shuffleKey(seed, resume.ownerId || resume.id) : index,
    }));
    const kept = starredOnly ? list.filter(({ rank }) => rank === 0) : list;
    if (activeSort === "suggested") return [...kept].sort((a, b) => a.rank - b.rank || a.key - b.key);
    if (activeSort === "shuffle") return [...kept].sort((a, b) => a.key - b.key);
    return kept;
  }, [resumes, starredOnly, activeSort, layoutStars, metIds, canShuffle, q, seed]);
  const shown = useMemo(() => ranked.map(({ resume }) => resume), [ranked]);

  const sectioned = canStar && activeSort === "suggested" && !q;
  const sections = useMemo(() => {
    const page = ranked.slice(0, visible);
    return SECTIONS.map((title, rank) => ({
      title,
      count: ranked.filter((item) => item.rank === rank).length,
      items: page.filter((item) => item.rank === rank).map(({ resume }) => resume),
    })).filter(({ items }) => items.length > 0);
  }, [ranked, visible]);

  const renderCard = (resume) => (
    <ResumeCard
      key={resume.id}
      resume={resume}
      logOneOnOne={canLogOneOnOne ? `/one-on-ones/new${resume.ownerId ? `?pledge=${resume.ownerId}` : ""}` : null}
      met={showMet && Boolean(resume.ownerId) && metIds.has(String(resume.ownerId))}
      star={canStar && resume.ownerId ? starFor(resume.ownerId) : null}
      onDelete={(id) => setResumes((prev) => prev.flatMap((r) => (r.id !== id ? [r] : r.ownerId ? [withoutResume(r)] : [])))}
    />
  );

  return (
    <>
      <section className="bg-navy text-paper">
        <div className="mx-auto max-w-7xl px-5 pb-5 pt-5 sm:px-8 sm:pb-8 sm:pt-10">
          <div className="flex items-center justify-between gap-4">
            <h1 className="font-display text-xl uppercase tracking-[0.12em] sm:text-3xl">{title}</h1>
            {showTree && <Button href="/brothers/tree" variant="light" size="sm">Family tree</Button>}
          </div>
          <div className="mt-4 flex sm:mt-6 items-center gap-3 rounded-full bg-paper px-5 text-ink ring-gold-bright/60 focus-within:ring-2">
            <MagnifyingGlassIcon className="h-5 w-5 shrink-0 text-muted" />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Name, major, or what they do"
              aria-label={`Search ${config.noun[1]}`}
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
        <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-5 py-2.5 sm:overflow-visible sm:px-8 sm:py-3">
          {filters.map(({ key, label, facet }) => (
            <FilterMenu
              key={key}
              label={label}
              options={facets[facet] || []}
              selected={selected[key]}
              onChange={(values) => update({ [key]: values })}
            />
          ))}

          {canStar && <StarredFilter on={starredOnly} onToggle={() => update({ starred: starredOnly ? "" : "1" })} />}

          <PillSelect
            value={activeSort}
            onChange={(e) => {
              if (e.target.value === "shuffle" && activeSort !== "shuffle") reshuffle();
              update({ sort: e.target.value });
            }}
            aria-label="Sort"
            className="max-sm:order-first sm:ml-auto"
          >
            {q && <option value="relevance">Best match</option>}
            {canStar && <option value="suggested">Starred first</option>}
            {canShuffle && <option value="shuffle">Shuffle</option>}
            <option value="name">Name (A–Z)</option>
            <option value="pc">Pledge class (newest)</option>
            <option value="graduation">Graduation (soonest)</option>
          </PillSelect>
        </div>
      </div>

      <section className="mx-auto w-full max-w-7xl flex-1 px-5 py-5 sm:px-8 sm:py-8">
        <div className="mb-5 flex min-h-7 flex-wrap items-center gap-2 text-sm">
          {!loading && !error && (
            <span className="mr-2 text-muted">
              {shown.length} {config.noun[shown.length === 1 ? 0 : 1]}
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
            title={
              starredOnly && !active.length && !q
                ? "No starred brothers yet"
                : q || hasFilters
                  ? `No ${config.noun[1]} found`
                  : pledgeView
                    ? config.pledgeEmpty
                    : config.empty
            }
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
            {sectioned ? (
              <div className="space-y-9 sm:space-y-12">
                {sections.map(({ title, count, items }) => (
                  <CardSection key={title} title={title} count={count}>
                    {items.map(renderCard)}
                  </CardSection>
                ))}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.slice(0, visible).map(renderCard)}</div>
            )}
            {visible < shown.length && <LoadMore count={visible} onLoad={() => setVisible((v) => v + PAGE_SIZE)} />}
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
