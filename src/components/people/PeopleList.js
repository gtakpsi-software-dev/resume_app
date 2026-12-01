"use client";

import Avatar from "@/components/ui/Avatar";
import { PillSelect } from "@/components/ui/Field";
import GraduationSelect from "./GraduationSelect";
import PledgeClassSelect from "./PledgeClassSelect";
import StandingSelect from "./StandingSelect";

const ROLE_OPTIONS = [
  { value: "pledge", label: "Pledge" },
  { value: "brother", label: "Brother" },
  { value: "admin", label: "Admin" },
];

const status = (person) => {
  if (!person.isActive) return { label: "Removed", className: "border border-transparent bg-danger/10 text-danger" };
  if (!person.registered) return { label: "Not signed up", className: "bg-mist text-muted border border-line" };
  return { label: "Signed up", className: "border border-transparent bg-success/10 text-success" };
};

function Row({ person, isSelf, checked, onToggle, onChange, onResume, onInfo, onRemovePhoto, busy }) {
  const badge = status(person);
  return (
    <li className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 px-5 py-4 sm:grid-cols-[auto_minmax(0,1fr)_8.5rem_6.5rem_6.5rem_6.5rem_6rem_7.5rem_5rem]">
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        disabled={isSelf}
        aria-label={`Select ${person.firstName} ${person.lastName}`}
        className="h-4 w-4 accent-navy disabled:opacity-30"
      />
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={`${person.firstName} ${person.lastName}`} photoUrl={person.photoUrl} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-ink">
            {person.firstName} {person.lastName}
            {isSelf && <span className="ml-2 text-xs text-muted">(you)</span>}
          </p>
          <p className="truncate text-sm text-muted">
            {person.email}
            {person.photoUrl && onRemovePhoto && (
              <button
                type="button"
                disabled={busy}
                onClick={onRemovePhoto}
                className="hit ml-3 text-xs underline underline-offset-4 hover:text-ink disabled:opacity-50"
              >
                Remove photo
              </button>
            )}
          </p>
        </div>
      </div>
      <div className="col-start-2 flex flex-wrap items-center gap-3 sm:contents">
        <PillSelect
          value={person.role}
          disabled={isSelf || busy || !person.isActive}
          onChange={(e) => onChange({ role: e.target.value })}
          aria-label={`Role for ${person.firstName} ${person.lastName}`}
          className={`w-fit ${isSelf || !person.isActive ? "opacity-60" : ""}`}
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r.value} value={r.value} disabled={r.value === "admin" && !person.registered}>{r.label}</option>
          ))}
        </PillSelect>
        <PledgeClassSelect
          variant="pill"
          value={person.pledgeClass}
          disabled={isSelf || busy || !person.isActive}
          onChange={(pledgeClass) => onChange({ pledgeClass })}
          aria-label={`Pledge class for ${person.firstName} ${person.lastName}`}
          className="w-fit"
        />
        <div className="flex flex-wrap gap-1.5 sm:flex-col">
          <GraduationSelect
            value={person.graduation}
            disabled={isSelf || busy || !person.isActive}
            onChange={(graduation) => onChange({ graduation })}
            aria-label={`Graduation for ${person.firstName} ${person.lastName}`}
            className="w-fit"
          />
          <StandingSelect
            value={person.standing}
            disabled={isSelf || busy || !person.isActive}
            onChange={(standing) => onChange({ standing })}
            aria-label={`Standing for ${person.firstName} ${person.lastName}`}
            className="w-fit"
          />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 sm:flex-col">
          <label className="flex items-center gap-2 text-xs text-ink-soft">
            <input
              type="checkbox"
              checked={person.role === "admin" || person.alumniEditor}
              disabled={isSelf || busy || !person.isActive || person.role === "admin"}
              onChange={(e) => onChange({ alumniEditor: e.target.checked })}
              className="h-4 w-4 accent-navy disabled:opacity-50"
            />
            Alumni
          </label>
          <label className="flex items-center gap-2 text-xs text-ink-soft">
            <input
              type="checkbox"
              checked={person.role === "admin" || Boolean(person.pledgeEd)}
              disabled={isSelf || busy || !person.isActive || person.role === "admin" || person.role === "pledge"}
              onChange={(e) => onChange({ pledgeEd: e.target.checked })}
              className="h-4 w-4 accent-navy disabled:opacity-50"
            />
            Pledge ed
          </label>
        </div>
        <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-0.5">
          <button
            type="button"
            disabled={!person.isActive}
            onClick={onResume}
            aria-label={`${person.resume ? "View" : "Add"} resume for ${person.firstName} ${person.lastName}`}
            className={`min-h-11 w-fit rounded-full border px-3 py-1 text-xs transition-colors disabled:opacity-40 sm:min-h-0 ${
              person.resume ? "border-navy text-ink hover:bg-navy hover:text-paper" : "border-dashed border-line text-muted hover:border-navy hover:text-ink"
            }`}
          >
            {person.resume ? "Resume" : "Add resume"}
          </button>
          {person.resume?.listed === false && (
            <span className="text-xs text-muted" title="They hid their resume from their Brothers card">Hidden</span>
          )}
          <button
            type="button"
            onClick={onInfo}
            aria-label={`Directory info for ${person.firstName} ${person.lastName}`}
            title={person.lockCount ? `${person.lockCount} field${person.lockCount === 1 ? "" : "s"} kept over the sheet` : "Directory info"}
            className="hit text-left text-xs text-muted underline underline-offset-4 hover:text-ink"
          >
            Info{person.lockCount ? ` · ${person.lockCount} kept` : ""}
          </button>
        </div>
        <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1">
          <span className={`w-fit rounded-full px-3 py-1 text-xs ${badge.className}`}>{badge.label}</span>
          {person.status && <span className="text-xs text-muted" title="Chapter status from the directory">{person.status}</span>}
        </div>
        {!isSelf && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onChange({ isActive: !person.isActive })}
            className="hit text-left text-sm text-muted underline underline-offset-4 hover:text-ink disabled:opacity-50 sm:text-right"
          >
            {person.isActive ? "Remove" : "Restore"}
          </button>
        )}
      </div>
    </li>
  );
}

export default function PeopleList({ people, selfId, selected, onToggle, onToggleAll, onChange, onResume, onInfo, onRemovePhoto, busy }) {
  const selectable = people.filter((p) => String(p.id) !== selfId);
  const allChecked = selectable.length > 0 && selectable.every((p) => selected.has(p.id));

  return (
    <div className="overflow-hidden rounded-[30px] border border-line bg-paper">
      <div className="flex items-center gap-4 border-b border-line bg-mist px-5 py-3 text-xs uppercase tracking-[0.15em] text-muted sm:grid sm:grid-cols-[auto_minmax(0,1fr)_8.5rem_6.5rem_6.5rem_6.5rem_6rem_7.5rem_5rem]">
        <input
          type="checkbox"
          checked={allChecked}
          onChange={() => onToggleAll(allChecked ? [] : selectable.map((p) => p.id))}
          aria-label="Select everyone shown"
          className="h-4 w-4 accent-navy"
        />
        <span>Name</span>
        <span className="hidden sm:block">Role</span>
        <span className="hidden sm:block">PC</span>
        <span className="hidden sm:block" title="Undergraduate graduation and class standing">Grad / Year</span>
        <span className="hidden sm:block" title="Alumni editor and pledge ed access">Access</span>
        <span className="hidden sm:block">Resume</span>
        <span className="hidden sm:block">Status</span>
        <span className="hidden sm:block" />
      </div>
      <ul className="divide-y divide-line">
        {people.map((person) => (
          <Row
            key={person.id}
            person={person}
            isSelf={String(person.id) === selfId}
            checked={selected.has(person.id)}
            onToggle={() => onToggle(person.id)}
            onChange={(changes) => onChange([person.id], changes)}
            onResume={() => onResume(person.id)}
            onInfo={() => onInfo(person.id)}
            onRemovePhoto={onRemovePhoto && (() => onRemovePhoto(person))}
            busy={busy}
          />
        ))}
      </ul>
    </div>
  );
}
