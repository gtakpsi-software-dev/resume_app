"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { alumniAPI } from "@/lib/api";
import useStars from "@/lib/useStars";
import AlumniEditor from "@/components/alumni/AlumniEditor";
import Modal from "@/components/ui/Modal";
import ProtectedRoute from "@/components/ProtectedRoute";
import AlumniCard from "@/components/alumni/AlumniCard";
import FilterMenu from "@/components/search/FilterMenu";
import { StarredFilter } from "@/components/ui/StarToggle";
import CardSection from "@/components/ui/CardSection";
import Button from "@/components/ui/Button";
import LoadMore from "@/components/ui/LoadMore";
import { PillSelect } from "@/components/ui/Field";
import EmptyState from "@/components/ui/EmptyState";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

const FILTERS = [
  { key: "industry", label: "Industry", facet: "industries" },
  { key: "location", label: "Location", facet: "locations" },
  { key: "decade", label: "Decade", facet: "decades" },
];

const PAGE_SIZE = 24;
const emptyFacets = { industries: [], locations: [], decades: [] };

function AlumniPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const q = params.get("q") || "";
  const sort = params.get("sort") || "";
  const archived = params.get("view") === "archived";
  const starredOnly = params.get("starred") === "1";
  const selected = useMemo(
    () => Object.fromEntries(FILTERS.map(({ key }) => [key, params.get(key)?.split(",").filter(Boolean) || []])),
    [params]
  );

  const [input, setInput] = useState(q);
  const [alumni, setAlumni] = useState([]);
  const [facets, setFacets] = useState(emptyFacets);
  const [canSeeContact, setCanSeeContact] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [total, setTotal] = useState(0);
  const [starredCount, setStarredCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [autoLoad, setAutoLoad] = useState(true);
  const listVersion = useRef(0);
  const [canEdit, setCanEdit] = useState(false);
  const [industryOptions, setIndustryOptions] = useState([]);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [pendingUpdates, setPendingUpdates] = useState(0);
  const { starFor, error: starError } = useStars("alum", true);

  const update = (changes) => {
    setNotice(null);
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
    listVersion.current += 1;
    setLoading(true);
    setError("");
    setAutoLoad(true);
    alumniAPI
      .list({ ...Object.fromEntries(params), limit: PAGE_SIZE }, { signal: controller.signal })
      .then(({ data }) => {
        setAlumni(data.data || []);
        setTotal(data.count || 0);
        setStarredCount(data.starredCount || 0);
        setFacets({ ...emptyFacets, ...data.facets });
        setCanSeeContact(Boolean(data.canSeeContact));
        setCanEdit(Boolean(data.canEdit));
        setIndustryOptions(data.industryOptions || []);
        setPendingUpdates(data.pendingUpdates || 0);
        setLoading(false);
      })
      .catch((err) => {
        if (err.code === "ERR_CANCELED") return;
        setError(err.response?.data?.message || "Could not load alumni. Try again.");
        setAlumni([]);
        setTotal(0);
        setLoading(false);
      });
    return () => controller.abort();
  }, [params, reloadKey]);

  const showMore = async () => {
    if (loadingMore) return;
    const version = listVersion.current;
    setLoadingMore(true);
    try {
      const { data } = await alumniAPI.list({ ...Object.fromEntries(params), limit: PAGE_SIZE, offset: alumni.length });
      if (version !== listVersion.current) return;
      setAlumni((current) => [...current, ...(data.data || [])]);
      setTotal(data.count || 0);
      setStarredCount(data.starredCount || 0);
      setAutoLoad(true);
    } catch (err) {
      if (version !== listVersion.current) return;
      setAutoLoad(false);
      setNotice({ tone: "error", text: err.response?.data?.message || "Could not load more alumni. Try again." });
    } finally {
      setLoadingMore(false);
    }
  };

  const finishEdit = (message) => {
    setEditing(null);
    setNotice({ tone: "success", text: message });
    setReloadKey((key) => key + 1);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { data } = await alumniAPI.exportCsv();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(data);
      link.download = `alumni-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      setNotice({ tone: "error", text: "Export failed. Try again." });
    } finally {
      setExporting(false);
    }
  };

  const activeSort = sort || (q ? "relevance" : "starred");
  const sectioned = activeSort === "starred" && !q && !archived;
  const sections = [
    { title: "Starred", count: starredCount, items: alumni.filter((alum) => alum.starred) },
    { title: "All alumni", count: total - starredCount, items: alumni.filter((alum) => !alum.starred) },
  ].filter(({ items }) => items.length > 0);
  const renderCard = (alum) => (
    <AlumniCard key={alum.id} alum={alum} canSeeContact={canSeeContact} onEdit={canEdit ? setEditing : undefined} star={archived ? null : starFor(alum.id)} />
  );

  const active = FILTERS.flatMap(({ key }) => selected[key].map((value) => ({ key, value })));
  const hasFilters = active.length > 0 || starredOnly;
  const clearAll = () => update({ industry: "", location: "", decade: "", starred: "" });

  return (
    <>
      <section className="bg-navy text-paper">
        <div className="mx-auto max-w-7xl px-5 pb-5 pt-5 sm:px-8 sm:pb-8 sm:pt-10">
          <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
            <div>
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold-light sm:text-sm">Epsilon Sigma</p>
              <h1 className="mt-1 font-display sm:mt-2 text-xl uppercase tracking-[0.12em] sm:text-3xl">Alumni</h1>
            </div>
            {canEdit && (
              <div className="no-scrollbar -mx-5 flex w-[calc(100%+2.5rem)] gap-2 overflow-x-auto px-5 sm:mx-0 sm:w-auto sm:flex-wrap sm:gap-3 sm:px-0">
                <Button href="/alumni/updates" variant="light" size="sm">
                  Updates{pendingUpdates > 0 && ` · ${pendingUpdates}`}
                </Button>
                <Button href="/alumni/verify" variant="light" size="sm">LinkedIn check</Button>
                <Button variant="light" size="sm" onClick={exportCsv} disabled={exporting} className="max-sm:hidden">
                  {exporting ? "Exporting..." : "Export CSV"}
                </Button>
                <Button variant="inverse" size="sm" onClick={() => setEditing("new")}>Add alum</Button>
              </div>
            )}
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-full bg-paper px-5 text-ink ring-gold-bright/60 focus-within:ring-2 sm:mt-6">
            <MagnifyingGlassIcon className="h-5 w-5 shrink-0 text-muted" />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Name, company, role, or city"
              aria-label="Search alumni"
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
          {FILTERS.map(({ key, label, facet }) => (
            <FilterMenu
              key={key}
              label={label}
              options={facets[facet] || []}
              selected={selected[key]}
              onChange={(values) => update({ [key]: values })}
            />
          ))}
          <StarredFilter on={starredOnly} onToggle={() => update({ starred: starredOnly ? "" : "1" })} />
          {canEdit && (
            <button
              type="button"
              onClick={() => update({ view: archived ? "" : "archived" })}
              className={`min-h-11 shrink-0 rounded-full border px-4 py-2 text-xs transition-colors sm:min-h-0 ${
                archived ? "border-navy bg-navy text-paper" : "border-line text-ink-soft hover:border-navy hover:text-ink"
              }`}
            >
              Archived
            </button>
          )}
          <PillSelect
            value={activeSort}
            onChange={(e) => update({ sort: e.target.value })}
            aria-label="Sort"
            className="max-sm:order-first sm:ml-auto"
          >
            {q && <option value="relevance">Best match</option>}
            <option value="starred">Starred first</option>
            <option value="name">Name (A–Z)</option>
            <option value="class">Most recent</option>
          </PillSelect>
        </div>
      </div>

      <section className="mx-auto w-full max-w-7xl flex-1 px-5 py-5 sm:px-8 sm:py-8">
        {notice && <Notice tone={notice.tone} className="mb-5">{notice.text}</Notice>}
        {starError && <Notice tone="error" className="mb-5">{starError}</Notice>}
        <div className="mb-5 flex min-h-7 flex-wrap items-center gap-2 text-sm">
          {!loading && !error && (
            <span className="mr-2 text-muted">
              {total.toLocaleString()} {canEdit && archived && "archived "}{total === 1 ? "alum" : "alumni"}
              {q && ` for “${q}”`}
            </span>
          )}
          {active.map(({ key, value }) => (
            <button
              key={`${key}-${value}`}
              type="button"
              onClick={() => update({ [key]: selected[key].filter((v) => v !== value) })}
              className="flex items-center gap-1 rounded-full border border-navy px-3 py-1 text-xs text-ink hover:bg-navy hover:text-paper"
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

        {loading ? (
          <Spinner />
        ) : error ? (
          <Notice tone="error">{error}</Notice>
        ) : alumni.length === 0 ? (
          <EmptyState
            title={starredOnly && !active.length && !q ? "No starred alumni yet" : "No alumni found"}
            description={
              starredOnly && !active.length && !q
                ? "Star alumni you'd like to reach out to and they'll show up here."
                : q
                  ? "Try a company, a city, or fewer words."
                  : "Try loosening your filters."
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
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{alumni.map(renderCard)}</div>
            )}
            {alumni.length < total && (
              <LoadMore count={alumni.length} onLoad={showMore} loading={loadingMore} auto={autoLoad} />
            )}
          </>
        )}
      </section>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add alum" : "Edit alum"}
        size="wide"
      >
        {editing && (
          <AlumniEditor
            key={editing}
            alumId={editing === "new" ? null : editing}
            industries={industryOptions}
            onSaved={finishEdit}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>
    </>
  );
}

export default function Alumni() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<Spinner />}>
        <AlumniPage />
      </Suspense>
    </ProtectedRoute>
  );
}
