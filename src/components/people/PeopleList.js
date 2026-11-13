"use client";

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

function Row({ person, isSelf, checked, onToggle, onChange, busy }) {
  const badge = status(person);
  return (
    <li className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 px-5 py-4 sm:grid-cols-[auto_minmax(0,1fr)_9rem_7rem_8rem_6rem]">
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        disabled={isSelf}
        aria-label={`Select ${person.firstName} ${person.lastName}`}
        className="h-4 w-4 accent-ink disabled:opacity-30"
      />
      <div className="min-w-0">
        <p className="truncate text-ink">
          {person.firstName} {person.lastName}
          {isSelf && <span className="ml-2 text-xs text-muted">(you)</span>}
        </p>
        <p className="truncate text-sm text-muted">{person.email}</p>
      </div>
      <div className="col-start-2 flex flex-wrap items-center gap-3 sm:contents">
        <select
          value={person.role}
          disabled={isSelf || busy || !person.isActive}
          onChange={(e) => onChange({ role: e.target.value })}
          aria-label={`Role for ${person.firstName} ${person.lastName}`}
          className="rounded-full border border-line bg-paper px-3 py-1.5 text-sm text-ink focus:border-ink focus:outline-none disabled:opacity-60"
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r.value} value={r.value} disabled={r.value === "admin" && !person.registered}>{r.label}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <input
            type="checkbox"
            checked={person.role === "admin" || person.alumniEditor}
            disabled={isSelf || busy || !person.isActive || person.role === "admin"}
            onChange={(e) => onChange({ alumniEditor: e.target.checked })}
            className="h-4 w-4 accent-ink disabled:opacity-50"
          />
          <span className="sm:sr-only">Edits alumni</span>
        </label>
        <span className={`w-fit rounded-full px-3 py-1 text-xs ${badge.className}`}>{badge.label}</span>
        {!isSelf && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onChange({ isActive: !person.isActive })}
            className="text-left text-sm text-muted underline underline-offset-4 hover:text-ink disabled:opacity-50 sm:text-right"
          >
            {person.isActive ? "Remove" : "Restore"}
          </button>
        )}
      </div>
    </li>
  );
}

export default function PeopleList({ people, selfId, selected, onToggle, onToggleAll, onChange, busy }) {
  const selectable = people.filter((p) => String(p.id) !== selfId);
  const allChecked = selectable.length > 0 && selectable.every((p) => selected.has(p.id));

  return (
    <div className="overflow-hidden rounded-[30px] border border-line bg-paper">
      <div className="flex items-center gap-4 border-b border-line bg-mist px-5 py-3 text-xs uppercase tracking-[0.15em] text-muted sm:grid sm:grid-cols-[auto_minmax(0,1fr)_9rem_7rem_8rem_6rem]">
        <input
          type="checkbox"
          checked={allChecked}
          onChange={() => onToggleAll(allChecked ? [] : selectable.map((p) => p.id))}
          aria-label="Select everyone shown"
          className="h-4 w-4 accent-ink"
        />
        <span>Name</span>
        <span className="hidden sm:block">Role</span>
        <span className="hidden sm:block">Edits alumni</span>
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
            busy={busy}
          />
        ))}
      </ul>
    </div>
  );
}
