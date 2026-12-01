"use client";

import { useEffect, useState } from "react";
import { alumniAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import { FIELD_LABELS, formatValue } from "./AlumniHistory";

const FIELDS = Object.keys(FIELD_LABELS).filter((key) => key !== "status");
const SEARCH_DELAY_MS = 300;
const REQUIRED_FOR_NEW = ["firstName", "lastName", "email"];
const CONTACT = ["email", "phone", "linkedin"];
const NAME = ["firstName", "lastName"];
const MATCH_LABELS = { email: " (email they entered matches)", link: " (from their personal link)" };

const when = (date) => new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const filled = (value) => formatValue(value) !== "empty";
const fullName = (a) => `${a.firstName} ${a.lastName}`;

const initialTarget = ({ match, candidates }) => {
  if (match) return String(match.alum.id);
  return candidates.length ? "" : "new";
};

function AlumSearch({ onPick }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (q.trim().length < 2) return setResults([]);
    let active = true;
    const timer = setTimeout(() => {
      alumniAPI
        .list({ q: q.trim(), limit: 5 })
        .then(({ data }) => active && setResults(data.data))
        .catch(() => active && setResults([]));
    }, SEARCH_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q]);

  return (
    <div className="relative">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the directory" aria-label="Search alumni" />
      {results.length > 0 && (
        <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-2xl border border-line bg-paper shadow-lg">
          {results.map((alum) => (
            <li key={alum.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(alum);
                  setQ("");
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-mist"
              >
                {alum.name} <span className="text-muted">{[alum.classLabel, alum.company].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MatchLine({ submission, target, record, picked, onTarget, onPick }) {
  const [changing, setChanging] = useState(!target);
  const nameOnly = !submission.match && submission.candidates.length > 0;

  const summary =
    target === "new" ? (
      <>Adds a <strong className="font-normal text-ink">new alum</strong> to the directory</>
    ) : record ? (
      <>
        Updates <strong className="font-normal text-ink">{fullName(record)}</strong>
        {submission.match && String(submission.match.alum.id) === target
          ? MATCH_LABELS[submission.match.by]
          : nameOnly ? " (same name, different email)" : ""}
      </>
    ) : (
      "Choose who this update is for"
    );

  return (
    <div className="space-y-3 rounded-2xl bg-mist px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
        <p>{summary}</p>
        {!changing && (
          <button type="button" onClick={() => setChanging(true)} className="hit text-xs text-muted underline underline-offset-4 hover:text-ink">
            Change
          </button>
        )}
      </div>
      {changing && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Select value={target} onChange={(e) => onTarget(e.target.value)} aria-label="Who is this update for?">
            {!target && <option value="">Choose who this is</option>}
            {submission.match && <option value={String(submission.match.alum.id)}>{fullName(submission.match.alum)}{MATCH_LABELS[submission.match.by]}</option>}
            {submission.candidates.map((a) => <option key={a.id} value={String(a.id)}>{fullName(a)} (same name)</option>)}
            {picked.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
            <option value="new">New alum</option>
          </Select>
          <AlumSearch onPick={onPick} />
        </div>
      )}
      {nameOnly && target && target !== "new" && (
        <p className="text-xs text-muted">The email doesn&apos;t match what&apos;s on file. Check it&apos;s the same person before approving.</p>
      )}
    </div>
  );
}

export default function SubmissionCard({ submission, onDone }) {
  const { data } = submission;
  const [records, setRecords] = useState(() =>
    Object.fromEntries([submission.match?.alum, ...submission.candidates].filter(Boolean).map((a) => [String(a.id), a]))
  );
  const [picked, setPicked] = useState([]);
  const [target, setTarget] = useState(() => initialTarget(submission));
  const [overrides, setOverrides] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isNew = target === "new";
  const record = target && !isNew ? records[target] : null;
  const ownLink = submission.match?.by === "link" && String(submission.match.alum.id) === target;
  const base = ownLink ? submission.basedOn : null;
  const clears = (key) => Boolean(base) && !NAME.includes(key) && !filled(data[key]) && filled(base[key]);
  const touched = (key) => !base || !(key in base) || formatValue(base[key]) !== formatValue(data[key]);
  const rows = FIELDS.filter((key) => filled(data[key]) || clears(key)).map((key) => ({
    key,
    current: record?.[key],
    submitted: data[key],
    removes: !filled(data[key]),
    stale: !touched(key),
    differs: isNew || formatValue(record?.[key]) !== formatValue(data[key]),
  }));
  const changes = rows.filter((row) => row.differs);
  const unchanged = rows.filter((row) => !row.differs);

  useEffect(() => {
    if (!target || isNew || records[target]) return;
    let active = true;
    alumniAPI
      .get(target)
      .then(({ data: res }) => active && setRecords((prev) => ({ ...prev, [target]: res.data })))
      .catch(() => active && setError("Couldn't load that alum."));
    return () => {
      active = false;
    };
  }, [target, isNew, records]);

  const pickSearched = (alum) => {
    setPicked((prev) => (prev.some((p) => p.id === alum.id) ? prev : [...prev, { id: alum.id, name: alum.name }]));
    setTarget(String(alum.id));
  };

  const isLocked = (row) => isNew && REQUIRED_FOR_NEW.includes(row.key);
  const replacesContact = (row) => !isNew && CONTACT.includes(row.key) && filled(row.current);
  const renames = (row) => !isNew && NAME.includes(row.key);
  const isChecked = (row) =>
    isLocked(row) || (overrides[`${target}:${row.key}`] ?? (ownLink ? !row.stale : !(replacesContact(row) || renames(row))));
  const fields = changes.filter(isChecked).map((row) => row.key);

  const act = async (action, message) => {
    setBusy(true);
    setError("");
    try {
      await action();
      onDone(message);
    } catch (err) {
      if (err.response?.data?.code === "already_reviewed") return onDone(err.response.data.message);
      setError(err.response?.data?.message || "Couldn't save. Try again.");
      setBusy(false);
    }
  };

  const name = fullName(data);
  const approve = () =>
    act(
      () => alumniAPI.approve(submission.id, isNew ? "new" : target, fields),
      isNew ? `Added ${name} to the directory.` : `Updated ${record ? fullName(record) : name}.`
    );

  let approveLabel = "Approve";
  if (isNew) approveLabel = "Add to directory";
  else if (fields.length) approveLabel = `Apply ${fields.length} ${fields.length === 1 ? "change" : "changes"}`;

  return (
    <article className="space-y-5 rounded-[30px] border border-line bg-paper p-5 sm:p-6">
      <header className="space-y-1">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-display text-lg uppercase tracking-[0.08em]">{name}</h3>
          <span className={`rounded-full px-3 py-0.5 text-xs ${isNew ? "bg-navy text-paper" : "border border-line text-ink-soft"}`}>
            {isNew ? "New alum" : "Update"}
          </span>
        </div>
        <p className="text-sm text-muted">
          {[data.email, when(submission.createdAt), submission.personal ? "Personal link" : null, submission.linkLabel].filter(Boolean).join(" · ")}
        </p>
      </header>

      {submission.message && <p className="border-l-2 border-navy pl-4 text-sm text-ink-soft">{submission.message}</p>}

      <MatchLine
        submission={submission}
        target={target}
        record={record}
        picked={picked}
        onTarget={setTarget}
        onPick={pickSearched}
      />

      {target && (record || isNew) && (
        <div>
          {changes.length ? (
            <ul className={isNew ? "grid sm:grid-cols-2 sm:gap-x-8" : "divide-y divide-line"}>
              {changes.map((row) => (
                <li key={row.key} className={isNew ? "border-b border-line" : ""}>
                  <label className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-0.5 py-2.5 text-sm sm:grid-cols-[auto_7rem_minmax(0,1fr)]">
                    <input
                      type="checkbox"
                      checked={isChecked(row)}
                      disabled={isLocked(row)}
                      onChange={(e) => setOverrides((prev) => ({ ...prev, [`${target}:${row.key}`]: e.target.checked }))}
                      className="h-4 w-4 translate-y-0.5 accent-navy disabled:opacity-40"
                    />
                    <span className="text-muted">{FIELD_LABELS[row.key]}</span>
                    <span className="col-start-2 break-words sm:col-start-auto">
                      {!isNew && filled(row.current) && (
                        <><span className="text-muted line-through decoration-muted/60">{formatValue(row.current)}</span><span className="text-muted"> → </span></>
                      )}
                      <span className={isChecked(row) ? "text-ink" : "text-muted"}>
                        {row.removes ? "Remove" : formatValue(row.submitted)}
                      </span>
                      {row.stale && (
                        <span className="mt-0.5 block text-xs text-muted">They left this as it was. The record changed after they opened the link.</span>
                      )}
                      {!ownLink && replacesContact(row) && (
                        <span className="mt-0.5 block text-xs text-muted">Replaces contact info on file. Tick only if you know this came from them.</span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Everything they sent already matches the directory.</p>
          )}
          {unchanged.length > 0 && (
            <p className="mt-3 text-xs text-muted">
              Already matches: {unchanged.map((row) => FIELD_LABELS[row.key]).join(", ")}
            </p>
          )}
        </div>
      )}

      <Notice tone="error">{error}</Notice>

      <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-5">
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => act(() => alumniAPI.reject(submission.id), `Rejected ${name}'s update.`)}>
          Reject
        </Button>
        <Button size="sm" disabled={busy || !target || (!isNew && !record)} onClick={approve}>
          {busy ? "Saving..." : approveLabel}
        </Button>
      </footer>
    </article>
  );
}
