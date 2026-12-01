"use client";

import { useCallback, useEffect, useState } from "react";
import { usersAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import CopyButton from "./CopyButton";

const FORMULA_START = /^[=+\-@\t\r]/;
const PHONE_LIKE = /^\+?[\d\s().-]+$/;
const sheetSafe = (value) => (FORMULA_START.test(value) && !PHONE_LIKE.test(value) ? `'${value}` : value);

const TABS = [
  { key: "pending", label: "To review" },
  { key: "copy", label: "Copy into the sheet" },
];

function PendingItem({ item, onDone }) {
  const [value, setValue] = useState(item.proposed);
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const act = async (request, text) => {
    setBusy(true);
    setError("");
    try {
      await request();
      onDone(text);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save that. Try again.");
      setBusy(false);
    }
  };

  const approve = () => {
    const clear = !value.trim();
    if (clear && !window.confirm(`Clear ${item.member?.name}'s ${item.label.toLowerCase()}?`)) return;
    act(() => usersAPI.approveCorrection(item.id, value, clear), `${item.label} ${clear ? "cleared" : "fixed"} for ${item.member?.name}.`);
  };

  return (
    <li className="space-y-3 px-4 py-4">
      <div className="text-sm">
        <p className="text-ink">
          {item.member?.name} <span className="text-muted">· {item.label}</span>
        </p>
        <p className="mt-1 text-ink-soft">
          <span className="text-muted">Now:</span> {item.current || "blank"}
        </p>
        {item.note && <p className="mt-1 text-ink-soft">“{item.note}”</p>}
      </div>
      <Notice tone="error">{error}</Notice>
      {rejecting ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why not (they'll see this)" maxLength={300} className="min-w-0 flex-1" aria-label="Reason" />
          <Button size="sm" variant="outline" onClick={() => setRejecting(false)} disabled={busy}>Back</Button>
          <Button size="sm" variant="danger" disabled={busy} onClick={() => act(() => usersAPI.rejectCorrection(item.id, reason), "Correction declined.")}>
            Decline
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Input value={value} onChange={(e) => setValue(e.target.value)} className="min-w-0 flex-1" aria-label={`New ${item.label}`} />
          <Button size="sm" variant="outline" onClick={() => setRejecting(true)} disabled={busy}>Decline</Button>
          <Button size="sm" disabled={busy} onClick={approve}>
            Approve
          </Button>
        </div>
      )}
    </li>
  );
}

function CopyItem({ item, onDone }) {
  const [busy, setBusy] = useState(false);
  const mark = async () => {
    setBusy(true);
    try {
      await usersAPI.markCorrectionCopied(item.id);
      onDone("Marked as copied.");
    } catch {
      setBusy(false);
    }
  };
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
      <span className="min-w-0 text-ink-soft">
        <span className="text-ink">{item.member?.name}</span> · {item.label}: <span className="text-ink">{item.applied || "blank"}</span>
      </span>
      <Button size="sm" variant="outline" onClick={mark} disabled={busy}>Copied</Button>
    </li>
  );
}

export default function CorrectionsQueue({ onCounts }) {
  const [view, setView] = useState("pending");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const { data: res } = await usersAPI.corrections(view);
      setData(res.data);
      onCounts?.(res.data.counts);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't load corrections. Try again.");
    }
  }, [view, onCounts]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const done = async (text) => {
    setNotice(text);
    await load();
  };

  const sheetText = (data?.items || []).map((i) => `${i.member?.name} — ${i.label}: ${i.applied ? sheetSafe(i.applied) : "(blank)"}`).join("\n");

  return (
    <div className="space-y-4 p-6">
      <div className="inline-flex rounded-full border border-line p-1">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setView(tab.key)}
            className={`rounded-full px-4 py-1.5 text-sm ${view === tab.key ? "bg-navy text-paper" : "text-ink-soft hover:text-ink"}`}
          >
            {tab.label} {data?.counts && <span className={view === tab.key ? "text-paper/85" : "text-muted"}>{data.counts[tab.key]}</span>}
          </button>
        ))}
      </div>
      <Notice tone="success">{notice}</Notice>
      <Notice tone="error">{error}</Notice>
      {view === "copy" && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-soft">
          <span>Fixes that are live in the app but not in the sheet yet. Copy them in so the next import matches.</span>
          <CopyButton text={sheetText} label="Copy all" />
        </div>
      )}
      {!data ? (
        <Spinner />
      ) : data.items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{view === "pending" ? "No corrections waiting." : "Nothing left to copy."}</p>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {data.items.map((item) =>
            view === "pending" ? <PendingItem key={item.id} item={item} onDone={done} /> : <CopyItem key={item.id} item={item} onDone={done} />
          )}
        </ul>
      )}
    </div>
  );
}
