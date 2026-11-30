export default function Tabs({ tabs, value, onChange }) {
  return (
    <div className="sticky top-16 z-30 border-b border-line bg-paper">
      <div role="tablist" className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-3 sm:px-8">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={value === t.key}
            onClick={() => onChange(t.key)}
            className={`shrink-0 rounded-full border px-4 py-2 text-xs transition-colors ${
              value === t.key ? "border-navy bg-navy text-paper" : "border-line text-ink-soft hover:border-navy hover:text-navy"
            }`}
          >
            {t.label}
            {t.count > 0 && <span className={value === t.key ? " text-paper/60" : " text-muted"}> {t.count}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
