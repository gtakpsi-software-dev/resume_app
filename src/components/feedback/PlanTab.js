"use client";

import { useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { feedbackAPI } from "@/lib/api";
import { errorMessage, formatDay, formatDeadline } from "@/lib/feedbackFormat";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";
import { quotaText } from "./QuotaInputs";
import TermForm from "./TermForm";
import WeekModal from "./WeekModal";

const nextChapterNumber = (weeks) =>
  weeks.reduce((max, week) => Math.max(max, Number(/(\d+)\s*$/.exec(week.label)?.[1]) || 0), 0) + 1;

function WeekRow({ week, term, onEdit, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-sm">
      <div className="min-w-0 flex-1">
        <p className="text-ink">
          {week.label}
          {week.chapterDate && <span className="ml-2 text-xs text-muted">meets {formatDay(week.chapterDate)}</span>}
        </p>
        <p className="text-xs text-muted">
          Due {formatDeadline(week.deadline)} · {week.quota ? <span className="text-ink-soft">{quotaText(week.quota)} (custom)</span> : quotaText(term.defaultQuota)}
          {week.note && ` · ${week.note}`}
        </p>
      </div>
      {confirming ? (
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>Keep</Button>
          <Button size="sm" variant="danger" onClick={() => onDelete(week)}>Delete</Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => onEdit(week)}>Edit</Button>
          <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/5" onClick={() => setConfirming(true)}>Delete</Button>
        </div>
      )}
    </li>
  );
}

function Purge({ term, onDone }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const purge = async () => {
    setBusy(true);
    setError("");
    try {
      await feedbackAPI.purgeTerm(term.id);
      setConfirming(false);
      onDone("Individual ratings and notes were deleted. Averages and summaries are kept.");
    } catch (err) {
      setError(errorMessage(err, "Couldn't delete the raw feedback."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-3 rounded-[30px] border border-danger/20 bg-paper p-6">
      <h3 className="font-display text-sm uppercase tracking-[0.12em] text-ink">End-of-semester cleanup</h3>
      <p className="text-sm text-muted">
        Deletes every individual rating and note for {term.term} {term.year}. Weekly totals, averages and summaries stay. Do this a few weeks after the semester ends.
      </p>
      <Notice tone="error">{error}</Notice>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-ink-soft">This can&apos;t be undone.</span>
          <Button size="sm" variant="outline" onClick={() => setConfirming(false)} disabled={busy}>Cancel</Button>
          <Button size="sm" variant="danger" onClick={purge} disabled={busy}>{busy ? "Deleting..." : "Delete raw feedback"}</Button>
        </div>
      ) : (
        <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/5" onClick={() => setConfirming(true)}>Delete raw feedback</Button>
      )}
    </section>
  );
}

export default function PlanTab({ term, weeks, onChanged }) {
  const { isAdmin } = useAuth();
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");

  const saved = (message) => {
    setEditing(null);
    onChanged(message);
  };

  const remove = async (week) => {
    setError("");
    try {
      await feedbackAPI.removeWeek(week.id);
      onChanged(`Deleted ${week.label}.`);
    } catch (err) {
      setError(errorMessage(err, "Couldn't delete that week."));
    }
  };

  if (!term) return <TermForm onSaved={onChanged} />;

  return (
    <div className="space-y-8">
      <TermForm key={term.id + term.updatedAt} term={term} onSaved={onChanged} />
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <h2 className="font-display text-sm uppercase tracking-[0.18em] text-ink">Weeks</h2>
          <Button size="sm" variant="outline" onClick={() => setEditing("new")}>Add week</Button>
        </div>
        <Notice tone="error">{error}</Notice>
        {weeks.length > 0 && (
          <ul className="divide-y divide-line overflow-hidden rounded-[30px] border border-line bg-paper">
            {weeks.map((week) => (
              <WeekRow key={week.id} week={week} term={term} onEdit={setEditing} onDelete={remove} />
            ))}
          </ul>
        )}
        {weeks.length === 0 && (
          <p className="rounded-[24px] border border-dashed border-line px-5 py-6 text-center text-sm text-muted">
            No weeks yet. Add each chapter week with its deadline and 1:1 requirements.
          </p>
        )}
      </section>
      {isAdmin && <Purge term={term} onDone={onChanged} />}
      <WeekModal
        open={Boolean(editing)}
        week={editing === "new" ? null : editing}
        term={term}
        nextLabel={`Chapter ${nextChapterNumber(weeks)}`}
        onClose={() => setEditing(null)}
        onSaved={saved}
      />
    </div>
  );
}
