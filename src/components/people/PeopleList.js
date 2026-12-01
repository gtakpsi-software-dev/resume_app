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

const COLUMNS = "xl:grid-cols-[auto_minmax(0,1fr)_7.25rem_7rem_7rem_6.5rem_6rem_7.5rem_4.5rem]";
const LINE = "xl:min-h-[34px] xl:items-center";

const status = (person) => {
  if (!person.isActive) return { label: "Removed", className: "border border-transparent bg-danger/10 text-danger" };
  if (!person.registered) return { label: "Not signed up", className: "bg-mist text-muted border border-line" };
  return { label: "Signed up", className: "border border-transparent bg-success/10 text-success" };
};

function Row({ person, isSelf, isOwner, checked, onToggle, onChange, onResume, onInfo, onRemovePhoto, busy }) {
  const badge = status(person);
  const lockedAdmin = person.role === "admin" && !isOwner;
  const name = `${person.firstName} ${person.lastName}`;
  return (
    <li className={`grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 px-5 py-5 xl:gap-x-6 ${COLUMNS}`}>
      <div className="flex h-[34px] items-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          disabled={isSelf || lockedAdmin}
          aria-label={`Select ${person.firstName} ${person.lastName}`}
          className="h-4 w-4 accent-navy disabled:opacity-30"
        />
      </div>
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex h-[34px] shrink-0 items-center">
          <Avatar name={name} photoUrl={person.photoUrl} size="sm" />
        </div>
        <div className="min-w-0">
          <p className="flex min-h-[34px] min-w-0 items-center gap-2 py-1 leading-snug text-ink">
            <span className="line-clamp-2 break-words" title={name}>{name}</span>
            {person.owner && (
              <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[11px] uppercase tracking-[0.12em] text-ink" title="Owners can add and remove admins">
                Owner
              </span>
            )}
            {isSelf && <span className="shrink-0 text-xs text-muted">(you)</span>}
          </p>
          <p className="-mt-1 truncate text-sm text-muted" title={person.email}>
            {person.email}
          </p>
          {person.photoUrl && onRemovePhoto && (
            <button
              type="button"
              disabled={busy}
              onClick={onRemovePhoto}
              className="hit mt-1 text-xs text-muted underline underline-offset-4 hover:text-ink disabled:opacity-50"
            >
              Remove photo
            </button>
          )}
        </div>
      </div>
      <div className="col-start-2 flex flex-wrap items-start gap-3 xl:contents">
        <PillSelect
          value={person.role}
          disabled={isSelf || busy || !person.isActive || lockedAdmin}
          onChange={(e) => onChange({ role: e.target.value })}
          aria-label={`Role for ${person.firstName} ${person.lastName}`}
          title={lockedAdmin ? "Only owners can change an admin" : undefined}
          className={`w-fit ${isSelf || !person.isActive || lockedAdmin ? "opacity-60" : ""}`}
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r.value} value={r.value} disabled={r.value === "admin" && (!person.registered || !isOwner)}>{r.label}</option>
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
        <div className="flex flex-wrap gap-1.5 xl:flex-col">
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
        <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1.5 xl:min-h-0 xl:flex-col xl:items-start xl:gap-1.5">
          <label className={`flex items-center gap-2 text-xs text-ink-soft ${LINE}`}>
            <input
              type="checkbox"
              checked={person.role === "admin" || person.alumniEditor}
              disabled={isSelf || busy || !person.isActive || person.role === "admin"}
              onChange={(e) => onChange({ alumniEditor: e.target.checked })}
              className="h-4 w-4 accent-navy disabled:opacity-50"
            />
            Alumni
          </label>
          <label className={`flex items-center gap-2 text-xs text-ink-soft ${LINE}`}>
            <input
              type="checkbox"
              checked={person.role === "admin" || Boolean(person.pledgeEd)}
              disabled={isSelf || busy || !person.isActive || person.role === "admin" || person.role === "pledge"}
              onChange={(e) => onChange({ pledgeEd: e.target.checked })}
              className="h-4 w-4 accent-navy disabled:opacity-50"
            />
            Pledge ed
          </label>
          {isOwner && person.role === "admin" && (
            <label className={`flex items-center gap-2 text-xs text-ink-soft ${LINE}`}>
              <input
                type="checkbox"
                checked={Boolean(person.owner)}
                disabled={isSelf || busy || !person.isActive}
                onChange={(e) => onChange({ owner: e.target.checked })}
                className="h-4 w-4 accent-navy disabled:opacity-50"
              />
              Owner
            </label>
          )}
        </div>
        <div className="flex min-h-11 items-center gap-3 xl:min-h-0 xl:flex-col xl:items-start xl:gap-1.5">
          <div className={`flex items-center gap-2 ${LINE}`}>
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
          </div>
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
        <div className="flex min-h-11 items-center gap-2 xl:min-h-0 xl:flex-col xl:items-start xl:gap-1.5">
          <div className={`flex ${LINE}`}>
            <span className={`w-fit whitespace-nowrap rounded-full px-3 py-1 text-xs ${badge.className}`}>{badge.label}</span>
          </div>
          {person.status && (
            <span className="px-1 text-xs text-muted" title="Chapter status from the directory">
              {person.status}
            </span>
          )}
        </div>
        {!isSelf && !lockedAdmin && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onChange({ isActive: !person.isActive })}
            className="hit flex min-h-11 items-center text-left text-sm text-muted underline underline-offset-4 hover:text-ink disabled:opacity-50 xl:min-h-[34px] xl:justify-self-end"
          >
            {person.isActive ? "Remove" : "Restore"}
          </button>
        )}
      </div>
    </li>
  );
}

export default function PeopleList({ people, selfId, isOwner, selected, onToggle, onToggleAll, onChange, onResume, onInfo, onRemovePhoto, busy }) {
  const selectable = people.filter((p) => String(p.id) !== selfId && (isOwner || p.role !== "admin"));
  const allChecked = selectable.length > 0 && selectable.every((p) => selected.has(p.id));

  return (
    <div className="overflow-hidden rounded-[30px] border border-line bg-paper">
      <div className={`flex items-center gap-4 border-b border-line bg-mist px-5 py-3 text-xs uppercase tracking-[0.15em] text-muted xl:grid xl:gap-x-6 ${COLUMNS}`}>
        <input
          type="checkbox"
          checked={allChecked}
          onChange={() => onToggleAll(allChecked ? [] : selectable.map((p) => p.id))}
          aria-label="Select everyone shown"
          className="h-4 w-4 accent-navy"
        />
        <span>Name</span>
        <span className="hidden xl:block">Role</span>
        <span className="hidden xl:block">PC</span>
        <span className="hidden xl:block" title="Undergraduate graduation and class standing">Grad / Year</span>
        <span className="hidden xl:block" title="Alumni editor and pledge ed access">Access</span>
        <span className="hidden xl:block">Resume</span>
        <span className="hidden xl:block">Status</span>
        <span className="hidden xl:block" />
      </div>
      <ul className="divide-y divide-line">
        {people.map((person) => (
          <Row
            key={person.id}
            person={person}
            isSelf={String(person.id) === selfId}
            isOwner={isOwner}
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
