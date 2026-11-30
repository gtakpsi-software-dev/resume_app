export default function Tabs({ tabs, value, onChange }) {
  return (
    <div className="sticky top-header z-30 border-b border-line bg-paper">
      <div role="tablist" className="no-scrollbar scroll-fade-x mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-2.5 pr-8 sm:px-8 sm:py-3">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={value === t.key}
            onClick={() => onChange(t.key)}
            className={`min-h-11 shrink-0 rounded-full border px-4 py-2 text-sm transition-colors sm:min-h-0 sm:text-xs ${
              value === t.key ? "border-navy bg-navy text-paper" : "border-line text-ink-soft hover:border-navy hover:text-navy"
            }`}
          >
            {t.label}
            {t.count > 0 && <span className={value === t.key ? " text-paper/85" : " text-muted"}> {t.count}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
