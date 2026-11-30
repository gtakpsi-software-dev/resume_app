export default function CardSection({ title, count, children }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-3 flex items-baseline gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-ink-soft sm:mb-4">
        {title}
        <span className="font-normal tracking-normal text-muted">{count}</span>
      </h2>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}
