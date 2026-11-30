"use client";

export default function PickList({ groups, selected, onToggle, onToggleGroup, disabled }) {
  return (
    <div className="max-h-[50vh] space-y-4 overflow-y-auto pr-1">
      {groups.map((group) => {
        const pickable = group.people.filter((p) => !p.locked);
        const allOn = pickable.length > 0 && pickable.every((p) => selected.has(String(p.id)));
        return (
          <section key={group.key} className="rounded-2xl border border-line">
            <header className="flex items-center gap-3 border-b border-line bg-mist px-4 py-2.5">
              <input
                type="checkbox"
                checked={allOn}
                disabled={disabled || !pickable.length}
                onChange={() => onToggleGroup(pickable.map((p) => String(p.id)), !allOn)}
                aria-label={`Select everyone in ${group.label}`}
                className="h-4 w-4 accent-navy disabled:opacity-30"
              />
              <span className="font-display text-xs uppercase tracking-[0.18em] text-ink">{group.label}</span>
              <span className="ml-auto text-xs text-muted">{group.people.length}</span>
            </header>
            <ul className="divide-y divide-line">
              {group.people.map((person) => (
                <li key={person.id}>
                  <label className={`flex items-start gap-3 px-4 py-3 ${person.locked ? "opacity-50" : "cursor-pointer hover:bg-mist/60"}`}>
                    <input
                      type="checkbox"
                      checked={selected.has(String(person.id))}
                      disabled={disabled || person.locked}
                      onChange={() => onToggle(String(person.id))}
                      className="mt-1 h-4 w-4 shrink-0 accent-navy"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm text-ink">{person.name}</span>
                      <span className="block truncate text-xs text-muted">{person.meta.filter(Boolean).join(" · ")}</span>
                      {person.note && <span className="mt-1 block text-xs text-ink-soft">{person.note}</span>}
                    </span>
                  </label>
                  {person.extra && <div className="px-4 pb-3 pl-11">{person.extra}</div>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export const togglePick = (setSelected) => ({
  one: (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    }),
  group: (ids, on) =>
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    }),
});
