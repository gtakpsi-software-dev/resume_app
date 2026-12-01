export default function ImportSection({ title, count, children }) {
  if (!count) return null;
  return (
    <details className="rounded-2xl border border-line" open={count <= 8}>
      <summary className="cursor-pointer px-4 py-3 text-sm text-ink">
        {title} <span className="text-muted">({count})</span>
      </summary>
      <ul className="max-h-48 space-y-1 overflow-y-auto border-t border-line px-4 py-3 text-sm text-ink-soft">{children}</ul>
    </details>
  );
}
