export default function Hero({ eyebrow, title, description, children, width = "max-w-6xl" }) {
  return (
    <section className="bg-ink text-paper">
      <div className={`mx-auto flex ${width} flex-wrap items-end justify-between gap-4 px-5 pb-8 pt-10 sm:px-8`}>
        <div className="min-w-0">
          {eyebrow && <p className="text-xs uppercase tracking-[0.3em] text-paper/60">{eyebrow}</p>}
          <h1 className="mt-2 font-display text-2xl uppercase tracking-[0.12em] sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 max-w-xl text-sm text-paper/70">{description}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}
