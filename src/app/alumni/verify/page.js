"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { alumniAPI } from "@/lib/api";
import ProtectedRoute from "@/components/ProtectedRoute";
import VerifyList from "@/components/alumni/VerifyList";
import VerifyPanel from "@/components/alumni/VerifyPanel";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

const BATCH_SIZES = [10, 15, 25];
const DEFAULT_BATCH = 15;
const DAYS_PER_MONTH = 30;

const errorMessage = (err, fallback) => err.response?.data?.message || fallback;

function Progress({ stats }) {
  const percent = stats.total ? Math.round((stats.fresh / stats.total) * 100) : 0;
  const months = Math.round(stats.freshDays / DAYS_PER_MONTH);
  return (
    <div className="w-full rounded-[30px] bg-paper/5 p-6 ring-1 ring-paper/15 sm:max-w-sm">
      <p className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold-light sm:text-sm">Up to date</p>
      <p className="mt-2 font-display text-4xl tracking-[0.04em]">{percent}%</p>
      <div
        role="progressbar"
        aria-label="Alumni checked recently"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-4 h-1.5 overflow-hidden rounded-full bg-paper/15"
      >
        <div className="h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-3 text-sm text-paper/85">
        {stats.fresh.toLocaleString()} of {stats.total.toLocaleString()} checked in the last {months} months ·{" "}
        {stats.never.toLocaleString()} never checked
      </p>
      {stats.claims.length > 0 && (
        <p className="mt-3 border-t border-paper/10 pt-3 text-xs text-paper/85">
          Checking now: {stats.claims.map((c) => `${c.mine ? "you" : c.name} (${c.count})`).join(", ")}
        </p>
      )}
    </div>
  );
}

function ClaimControl({ busy, onClaim }) {
  const [size, setSize] = useState(DEFAULT_BATCH);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div role="group" aria-label="How many to claim" className="flex rounded-full border border-paper/30 p-1">
        {BATCH_SIZES.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setSize(n)}
            aria-pressed={size === n}
            className={`min-h-11 min-w-11 rounded-full px-3 py-1 text-sm transition-colors sm:min-h-0 sm:min-w-0 sm:text-xs ${size === n ? "bg-gold text-navy-deep" : "text-paper/85 hover:text-paper"}`}
          >
            {n}
          </button>
        ))}
      </div>
      <Button variant="inverse" size="sm" onClick={() => onClaim(size)} disabled={busy}>
        {busy ? "Claiming..." : `Claim ${size}`}
      </Button>
    </div>
  );
}

function VerifyPage() {
  const [batch, setBatch] = useState(null);
  const [stats, setStats] = useState(null);
  const [industries, setIndustries] = useState([]);
  const [selected, setSelected] = useState(0);
  const detail = useRef(null);
  const [showDetail, setShowDetail] = useState(false);
  const [error, setError] = useState("");
  const [panelError, setPanelError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [checkedCount, setCheckedCount] = useState(0);

  const load = useCallback(async () => {
    try {
      const { data } = await alumniAPI.verifyQueue();
      setBatch(data.data);
      setStats(data.stats);
      setIndustries(data.industries || []);
      setSelected((index) => Math.min(index, Math.max(0, data.data.length - 1)));
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Couldn't load your alumni to check."));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const claim = async (count) => {
    setClaiming(true);
    setNotice("");
    try {
      const { data } = await alumniAPI.claimToVerify(count);
      setNotice(
        data.data.claimed
          ? `Claimed ${data.data.claimed}. They're yours for the next ${stats?.claimHours || 48} hours.`
          : "Everyone has been checked recently. Nothing left to claim."
      );
      await load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't claim alumni. Try again."));
    } finally {
      setClaiming(false);
    }
  };

  const removeCurrent = (alum) => {
    setBatch((current) => current.filter((a) => a.id !== alum.id));
    setSelected((index) => Math.min(index, Math.max(0, batch.length - 2)));
    setPanelError("");
  };

  const check = async (changes) => {
    const alum = batch[selected];
    setBusy(true);
    try {
      await alumniAPI.verify(alum.id, alum.updatedAt, changes);
      removeCurrent(alum);
      setCheckedCount((n) => n + 1);
      setStats((s) => ({
        ...s,
        fresh: s.fresh + 1,
        never: s.never - (alum.lastVerifiedAt ? 0 : 1),
        claims: s.claims.map((c) => (c.mine ? { ...c, count: c.count - 1 } : c)).filter((c) => c.count > 0),
      }));
    } catch (err) {
      setPanelError(errorMessage(err, "Couldn't save. Try again."));
      if (err.response?.status === 409) load();
    } finally {
      setBusy(false);
    }
  };

  const skip = async () => {
    const alum = batch[selected];
    setBusy(true);
    try {
      await alumniAPI.releaseVerify([alum.id]);
      removeCurrent(alum);
    } catch (err) {
      setPanelError(errorMessage(err, "Couldn't skip. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const releaseAll = async () => {
    try {
      await alumniAPI.releaseVerify();
      setNotice("Released your batch so someone else can take it.");
      await load();
    } catch (err) {
      setNotice(errorMessage(err, "Couldn't release. Try again."));
    }
  };

  const select = (index) => {
    setSelected(index);
    setPanelError("");
    setShowDetail(true);
    if (window.matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => detail.current?.scrollIntoView({ block: "start" }));
  };

  const current = batch?.[selected];

  let body;
  if (error) body = <Notice tone="error">{error}</Notice>;
  else if (!batch) body = <Spinner />;
  else if (!batch.length) {
    body = (
      <EmptyState
        title={checkedCount ? "Batch done" : "Nothing claimed yet"}
        description={
          checkedCount
            ? `You checked ${checkedCount} ${checkedCount === 1 ? "alum" : "alumni"}. Claim another batch whenever you're ready.`
            : "Claim a batch of the alumni who have gone longest without a check. Claims last two days so nobody doubles up."
        }
        action={<Button onClick={() => claim(DEFAULT_BATCH)} disabled={claiming}>{claiming ? "Claiming..." : `Claim ${DEFAULT_BATCH}`}</Button>}
      />
    );
  } else {
    body = (
      <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className={`lg:sticky lg:top-24 ${showDetail ? "hidden lg:block" : ""}`}>
          <VerifyList batch={batch} selected={selected} onSelect={select} onReleaseAll={releaseAll} />
        </div>
        <div ref={detail} className={`scroll-mt-[calc(var(--header-h)+0.75rem)] space-y-4 ${showDetail ? "" : "hidden lg:block"}`}>
          <div className="flex items-center justify-between gap-3 text-sm text-muted">
            <button type="button" onClick={() => setShowDetail(false)} className="-ml-2 min-h-11 px-2 hover:text-ink lg:hidden">
              ← All alumni
            </button>
            <span>
              {selected + 1} of {batch.length}
              {checkedCount > 0 && ` · ${checkedCount} checked this session`}
            </span>
          </div>
          <VerifyPanel
            key={current.id}
            alum={current}
            industries={industries}
            busy={busy}
            error={panelError}
            onCheck={check}
            onSkip={skip}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      <section className="bg-navy text-paper">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-5 px-5 pb-6 pt-5 sm:gap-8 sm:px-8 sm:pb-10 sm:pt-10">
          <div className="max-w-xl">
            <Link href="/alumni" className="hit font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold-light sm:text-sm hover:text-paper">
              ← Alumni
            </Link>
            <h1 className="mt-1 font-display text-xl uppercase tracking-[0.12em] sm:mt-2 sm:text-3xl">LinkedIn check</h1>
            <p className="mt-2 text-sm text-paper/85">
              Work through the alumni nobody has looked at in a while. Open their LinkedIn, fix anything that changed, and
              mark them checked. Every save goes in the alum&apos;s history.
            </p>
            <div className="mt-6">
              <ClaimControl busy={claiming} onClaim={claim} />
            </div>
          </div>
          {stats && <Progress stats={stats} />}
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-5 py-8 sm:px-8">
        {notice && <Notice>{notice}</Notice>}
        {body}
      </div>
    </>
  );
}

export default function AlumniVerify() {
  return (
    <ProtectedRoute role="alumniEditor">
      <VerifyPage />
    </ProtectedRoute>
  );
}
