"use client";

import { useCallback, useEffect, useState } from "react";
import { bigsAPI } from "@/lib/api";
import { pledgeClassLabel } from "@/lib/pledgeClass";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import BigPicker from "./BigPicker";

function PledgeRow({ pledge, choice, onChoose, onClear, onUndo }) {
  const [picking, setPicking] = useState(false);
  const shown = choice === undefined ? pledge.big : choice;
  const changed = choice !== undefined;
  return (
    <li className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:items-start sm:gap-6">
      <div className="min-w-0">
        <p className="text-ink">{pledge.name}</p>
        <p className="text-xs text-muted">{pledge.family ? `Family: ${pledge.family}` : "No family yet"}</p>
      </div>
      <div className="min-w-0 space-y-2">
        {!picking && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={`text-sm ${shown ? "text-ink" : "text-muted"}`}>
              {shown ? `Big: ${shown.name}` : "No big yet"}
              {changed && <span className="ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-[11px] text-ink">not saved</span>}
            </span>
            <button type="button" onClick={() => setPicking(true)} className="hit text-xs text-muted underline underline-offset-4 hover:text-ink">
              {shown ? "Change" : "Set big"}
            </button>
            {shown && (
              <button type="button" onClick={onClear} className="hit text-xs text-muted underline underline-offset-4 hover:text-ink">
                Clear
              </button>
            )}
            {changed && (
              <button type="button" onClick={onUndo} className="hit text-xs text-muted underline underline-offset-4 hover:text-ink">
                Undo
              </button>
            )}
          </div>
        )}
        {picking && (
          <>
            <BigPicker
              label={`Big for ${pledge.name}`}
              onPick={(person) => {
                onChoose(person);
                setPicking(false);
              }}
            />
            <button type="button" onClick={() => setPicking(false)} className="hit text-xs text-muted underline underline-offset-4 hover:text-ink">
              Cancel
            </button>
          </>
        )}
      </div>
    </li>
  );
}

export default function SetBigsTab() {
  const [data, setData] = useState(null);
  const [choices, setChoices] = useState({});
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: res } = await bigsAPI.pledges();
      setData(res.data);
      setChoices({});
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Couldn't load pledges." });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pending = Object.entries(choices);

  const save = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const assignments = pending.map(([pledgeId, choice]) => (choice ? { pledgeId, kind: choice.kind, id: choice.id } : { pledgeId, clear: true }));
      const { data: res } = await bigsAPI.assignPledges(assignments);
      await load();
      setNotice({ tone: "success", text: `Saved ${res.data.saved} ${res.data.saved === 1 ? "big" : "bigs"}. Pledges joined their big's family.` });
    } catch (err) {
      const problems = err.response?.data?.data?.problems;
      setNotice({ tone: "error", text: problems?.length ? problems.map((p) => p.problem).join(" ") : err.response?.data?.message || "Couldn't save bigs." });
    } finally {
      setSaving(false);
    }
  };

  if (!data) return notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : <Spinner />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display uppercase tracking-[0.1em] text-ink">Bigs · {pledgeClassLabel(data.pledgeClass)} class</h2>
          <p className="mt-1 text-sm text-muted">Set each pledge&apos;s big after reveal. Pledges join their big&apos;s family automatically.</p>
        </div>
        <Button onClick={save} disabled={saving || !pending.length}>
          {saving ? "Saving…" : pending.length ? `Save ${pending.length} ${pending.length === 1 ? "change" : "changes"}` : "Save"}
        </Button>
      </div>
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {!data.pledges.length ? (
        <p className="text-sm text-muted">No pledges in the current class.</p>
      ) : (
        <ul className="divide-y divide-line rounded-[30px] border border-line bg-paper px-5">
          {data.pledges.map((pledge) => (
            <PledgeRow
              key={pledge.id}
              pledge={pledge}
              choice={choices[pledge.id]}
              onChoose={(person) => setChoices((c) => ({ ...c, [pledge.id]: person }))}
              onClear={() => setChoices((c) => ({ ...c, [pledge.id]: null }))}
              onUndo={() =>
                setChoices((c) => {
                  const next = { ...c };
                  delete next[pledge.id];
                  return next;
                })
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}
