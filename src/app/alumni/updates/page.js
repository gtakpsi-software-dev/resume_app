"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import { alumniAPI } from "@/lib/api";
import ProtectedRoute from "@/components/ProtectedRoute";
import QueueList from "@/components/alumni/QueueList";
import SubmissionCard from "@/components/alumni/SubmissionCard";
import UpdateLinks, { NewLinkModal } from "@/components/alumni/UpdateLinks";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import { useAuth } from "@/lib/AuthContext";

const TABS = [
  { key: "pending", label: "To review" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "links", label: "Links" },
];

const EMPTY = {
  pending: { title: "All caught up", description: "New responses from your update links land here." },
  approved: { title: "Nothing approved yet", description: "Updates you approve are listed here." },
  rejected: { title: "Nothing rejected", description: "Updates you reject are listed here." },
};

const when = (date) => new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

function Reviewed({ submissions, status }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-[30px] border border-line bg-paper">
      {submissions.map((s) => {
        const name = `${s.data.firstName} ${s.data.lastName}`;
        return (
          <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-4 text-sm">
            <span className="text-ink">
              {name}
              {status === "approved" && s.alum && s.alum.name !== name && <span className="text-muted"> → {s.alum.name}</span>}
            </span>
            <span className="text-muted">
              {s.reviewedByName || "Someone"} · {when(s.reviewedAt)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Inbox({ submissions, cursor, setCursor, onDone }) {
  const [showDetail, setShowDetail] = useState(false);
  const index = Math.min(cursor, submissions.length - 1);
  const current = submissions[index];

  const select = (next) => {
    setCursor(next);
    setShowDetail(true);
    if (window.matchMedia("(max-width: 1023px)").matches) window.scrollTo({ top: 0 });
  };

  const step = (delta) => setCursor(Math.max(0, Math.min(submissions.length - 1, index + delta)));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className={`lg:sticky lg:top-36 ${showDetail ? "hidden lg:block" : ""}`}>
        <QueueList submissions={submissions} selected={index} onSelect={select} />
      </div>

      <div className={`space-y-4 ${showDetail ? "" : "hidden lg:block"}`}>
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setShowDetail(false)} className="-ml-2 min-h-11 px-2 text-sm text-muted hover:text-ink lg:hidden">
            ← All responses
          </button>
          <span className="text-sm text-muted lg:order-first">
            {index + 1} of {submissions.length}
          </span>
          <div className="flex gap-2">
            {[
              { label: "Previous response", icon: ChevronLeftIcon, delta: -1, disabled: index === 0 },
              { label: "Next response", icon: ChevronRightIcon, delta: 1, disabled: index === submissions.length - 1 },
            ].map(({ label, icon: Icon, delta, disabled }) => (
              <button
                key={label}
                type="button"
                onClick={() => step(delta)}
                disabled={disabled}
                aria-label={label}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-paper text-ink-soft hover:border-navy hover:text-ink disabled:opacity-30 sm:h-auto sm:w-auto sm:p-2"
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
        <SubmissionCard key={current.id} submission={current} onDone={onDone} />
      </div>
    </div>
  );
}

function UpdatesPage() {
  const { hasFeature, features } = useAuth();
  const linksPaused = "alumniUpdateLinks" in features && !hasFeature("alumniUpdateLinks");
  const [tab, setTab] = useState("pending");
  const [submissions, setSubmissions] = useState(null);
  const [counts, setCounts] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [linksKey, setLinksKey] = useState(0);
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (tab === "links") return;
    let active = true;
    alumniAPI
      .submissions(tab)
      .then(({ data }) => {
        if (!active) return;
        setSubmissions(data.data);
        setCounts(data.counts);
        setError("");
      })
      .catch((err) => active && setError(err.response?.data?.message || "Couldn't load updates."));
    return () => {
      active = false;
    };
  }, [tab, reloadKey]);

  const switchTab = (key) => {
    setNotice("");
    setSubmissions(null);
    setCursor(0);
    setTab(key);
  };

  const refresh = () => setReloadKey((k) => k + 1);

  const done = (message) => {
    setNotice(message);
    refresh();
  };

  let body;
  if (tab === "links") body = <UpdateLinks key={linksKey} onChanged={refresh} />;
  else if (!submissions) body = <Spinner />;
  else if (!submissions.length) body = <EmptyState {...EMPTY[tab]} />;
  else if (tab === "pending") body = <Inbox submissions={submissions} cursor={cursor} setCursor={setCursor} onDone={done} />;
  else body = <Reviewed submissions={submissions} status={tab} />;

  return (
    <>
      <section className="bg-navy text-paper">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-4 px-5 pb-5 pt-5 sm:px-8 sm:pb-8 sm:pt-10">
          <div>
            <Link href="/alumni" className="hit font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold-light sm:text-sm hover:text-paper">
              ← Alumni
            </Link>
            <h1 className="mt-1 font-display text-xl uppercase tracking-[0.12em] sm:text-3xl">Updates</h1>
            <p className="mt-2 max-w-xl text-sm text-paper/85">
              Alumni send updates through private links. Nothing changes in the directory until you approve it.
            </p>
          </div>
          <Button variant="inverse" size="sm" onClick={() => setCreating(true)}>New shared link</Button>
        </div>
      </section>

      <div className="sticky top-header z-30 border-b border-line bg-paper">
        <div className="no-scrollbar scroll-fade-x mx-auto flex max-w-7xl gap-2 overflow-x-auto px-5 py-2.5 pr-8 sm:px-8 sm:py-3">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => switchTab(t.key)}
              className={`min-h-11 shrink-0 rounded-full border px-4 py-2 text-sm transition-colors sm:min-h-0 sm:text-xs ${
                tab === t.key ? "border-navy bg-navy text-paper" : "border-line text-ink-soft hover:border-navy hover:text-ink"
              }`}
            >
              {t.label}
              {t.key in counts && <span className={tab === t.key ? " text-paper/85" : " text-muted"}> {counts[t.key]}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-5 py-5 sm:px-8 sm:py-8">
        {notice && <Notice tone="success">{notice}</Notice>}
        {linksPaused && <Notice tone="error">Update links are turned off right now, so alumni can&apos;t open their links and new ones can&apos;t be made.</Notice>}
        <Notice tone="error">{error}</Notice>
        {body}
      </div>

      <NewLinkModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={() => {
          setLinksKey((k) => k + 1);
          if (tab !== "links") switchTab("links");
        }}
      />
    </>
  );
}

export default function AlumniUpdates() {
  return (
    <ProtectedRoute role="alumniEditor">
      <UpdatesPage />
    </ProtectedRoute>
  );
}
