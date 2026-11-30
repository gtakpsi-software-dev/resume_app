"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usersAPI } from "@/lib/api";
import { GRAD_TERMS, graduationOptions, graduationValue, parseGraduationValue } from "@/lib/graduation";
import { downloadRoundCsv } from "@/lib/roundCsv";
import Button from "@/components/ui/Button";
import { PillSelect } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import PickList, { togglePick } from "./PickList";

const NO_YEAR = "none";
const YEAR_ONLY = "year-only";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

const EMAIL_REASONS = {
  off: "You chose not to email them.",
  not_configured: "Email isn't set up on the server yet (GMAIL_USER and GMAIL_APP_PASSWORD), so nothing was sent.",
  no_site_url: "The server doesn't know the site's address (APP_URL), so nothing was sent.",
  round_failed: "Their update links couldn't be created. Start an update round from Alumni → Updates instead.",
};

const alumNote = (p) => {
  if (p.isSelf) return "You can't graduate yourself. Ask another admin.";
  const match = p.alum
    ? `Updates the existing alumni record for ${p.alum.name}${p.alum.archived ? " (restores it from Archived)" : ""}`
    : "Creates a new alumni record";
  const carried = [p.carries.email, p.carries.phone, p.carries.linkedin && "LinkedIn", p.carries.major].filter(Boolean);
  const detail = p.hasResume
    ? carried.length ? ` with ${carried.join(", ")}` : ""
    : ". No resume on file, so only their name, PC, and email carry over";
  return `${match}${detail}.`;
};

const groupKey = (p) => (p.yearOnly ? YEAR_ONLY : p.graduation ? graduationValue(p.graduation) : NO_YEAR);

const groupOrder = (key, people) => {
  if (key === YEAR_ONLY) return Number.MAX_SAFE_INTEGER - 1;
  if (key === NO_YEAR) return Number.MAX_SAFE_INTEGER;
  const { graduation } = people[0];
  return graduation.year * 3 + GRAD_TERMS.indexOf(graduation.term);
};

const groupLabel = (key, people) => {
  if (key === YEAR_ONLY) return "Year only on their resume — set the semester to include them";
  if (key === NO_YEAR) return "No graduation on file";
  return `${people[0].graduation.term} ${people[0].graduation.year}`;
};

function SemesterPicker({ person, onSet, disabled }) {
  if (person.isSelf || (!person.yearOnly && person.graduation)) return null;
  return (
    <PillSelect
      aria-label={`Undergrad graduation for ${person.name}`}
      value=""
      disabled={disabled}
      onChange={(e) => onSet(person, parseGraduationValue(e.target.value))}
      className="w-fit"
    >
      <option value="">Set undergrad graduation…</option>
      {graduationOptions(null).map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </PillSelect>
  );
}

function Results({ result, onClose }) {
  const failed = result.results.filter((r) => r.error);
  const notEmailed = result.results.filter((r) => !r.error && !r.emailed);
  const { round, email, links } = result;
  return (
    <div className="space-y-5 p-6">
      <Notice tone={failed.length ? "error" : "success"}>
        {plural(result.graduated, "brother")} graduated.
        {failed.length > 0 && ` ${failed.length} couldn't be graduated; their accounts weren't touched.`}
      </Notice>
      {failed.length > 0 && (
        <ul className="space-y-2 text-sm">
          {failed.map((r) => (
            <li key={r.id} className="rounded-2xl border border-line px-4 py-3">
              <span className="text-ink">{r.name}</span> <span className="text-muted">· {r.error}</span>
            </li>
          ))}
        </ul>
      )}
      {round && (
        <div className="space-y-3 rounded-2xl bg-mist px-4 py-4 text-sm text-ink-soft">
          <p>
            Started the update round <span className="text-ink">{round.label}</span> with a personal link for each graduate.
            {email.sent > 0 && ` Emailed ${plural(email.sent, "graduate")} their link.`}
          </p>
          {email.reason && <p>{EMAIL_REASONS[email.reason]}</p>}
          {notEmailed.length > 0 && links.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="outline" onClick={() => downloadRoundCsv(round.label, links)}>
                Download links CSV
              </Button>
              <span className="text-xs text-muted">Only available now. Use it to mail-merge the links yourself.</span>
            </div>
          )}
        </div>
      )}
      {!round && email?.reason && <Notice tone="error">{EMAIL_REASONS[email.reason]}</Notice>}
      <div className="flex justify-end border-t border-line pt-5">
        <Button size="sm" onClick={onClose}>Done</Button>
      </div>
    </div>
  );
}

export default function GraduateBrothers({ onChanged, onClose }) {
  const [people, setPeople] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [emailLinks, setEmailLinks] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const pick = togglePick(setSelected);

  const load = useCallback(
    (keep) =>
      usersAPI
        .graduatePreview()
        .then(({ data }) => {
          setPeople(data.data.people);
          setSelected((prev) => {
            const next = new Set(data.data.people.filter((p) => p.selected).map((p) => String(p.id)));
            if (keep) data.data.people.forEach((p) => prev.has(String(p.id)) && next.add(String(p.id)));
            return next;
          });
        })
        .catch((err) => setError(err.response?.data?.message || "Couldn't load brothers. Try again.")),
    []
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const setSemester = useCallback(
    async (person, graduation) => {
      if (!graduation) return;
      setSaving(true);
      setError("");
      try {
        await usersAPI.update([person.id], { graduation });
        await load(true);
      } catch (err) {
        setError(err.response?.data?.message || "Couldn't save that semester.");
      } finally {
        setSaving(false);
      }
    },
    [load]
  );

  const groups = useMemo(() => {
    if (!people) return [];
    const map = new Map();
    people.forEach((p) => {
      const key = groupKey(p);
      const row = {
        ...p,
        locked: p.isSelf,
        meta: [p.email, p.pledgeClass && `PC ${p.pledgeClass}`, p.graduationLabel, p.role === "admin" && "Admin"],
        note: alumNote(p),
        extra: <SemesterPicker person={p} onSet={setSemester} disabled={saving} />,
      };
      map.set(key, [...(map.get(key) || []), row]);
    });
    return [...map.entries()]
      .sort(([a, x], [b, y]) => groupOrder(a, x) - groupOrder(b, y))
      .map(([key, list]) => ({ key, label: groupLabel(key, list), people: list }));
  }, [people, saving, setSemester]);

  const count = plural(selected.size, "brother");

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const { data } = await usersAPI.graduate([...selected], emailLinks);
      setResult(data.data);
      onChanged();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't graduate them. Try again.");
      setConfirming(false);
    } finally {
      setSaving(false);
    }
  };

  if (result) return <Results result={result} onClose={onClose} />;
  if (!people) return <div className="p-6">{error ? <Notice tone="error">{error}</Notice> : <Spinner />}</div>;

  if (confirming) {
    return (
      <div className="space-y-5 p-6">
        <Notice tone="error">
          Graduating {count} deletes their accounts, resumes, and photos. They move to the alumni directory and can&apos;t sign in
          anymore. This can&apos;t be undone.
        </Notice>
        <p className="text-sm text-ink-soft">
          {emailLinks
            ? "Each graduate gets one email from the chapter Gmail with a personal link to check their alumni info."
            : "Nobody gets emailed. You'll get a one-time CSV of their personal links instead."}
        </p>
        <div className="flex justify-end gap-3 border-t border-line pt-5">
          <Button variant="outline" size="sm" onClick={() => setConfirming(false)} disabled={saving}>Back</Button>
          <Button variant="danger" size="sm" onClick={save} disabled={saving}>
            {saving ? "Graduating..." : `Graduate ${count}`}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-6">
      <Notice tone="error">{error}</Notice>
      {people.length ? (
        <>
          <p className="text-sm text-ink-soft">
            Everyone you check gets an alumni record, and their account and resume are deleted. Brothers whose graduation semester ends
            by the end of this semester are checked to start.
          </p>
          <PickList groups={groups} selected={selected} onToggle={pick.one} onToggleGroup={pick.group} disabled={saving} />
          <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
            <input
              type="checkbox"
              checked={emailLinks}
              onChange={(e) => setEmailLinks(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-ink"
            />
            <span>
              Email each graduate their update link
              <span className="mt-0.5 block text-xs text-muted">
                One email from the chapter Gmail with a personal link to check their alumni info. Turn off to get a CSV instead.
              </span>
            </span>
          </label>
        </>
      ) : (
        <p className="text-sm text-ink-soft">There are no active brothers right now.</p>
      )}
      <div className="flex justify-end gap-3 border-t border-line pt-5">
        <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
        <Button variant="danger" size="sm" onClick={() => setConfirming(true)} disabled={!selected.size || saving}>
          Graduate {count}
        </Button>
      </div>
    </div>
  );
}
