export default function Hero({ eyebrow, title, description, children, width = "max-w-6xl" }) {
  return (
    <section className="bg-navy text-paper">
      <div className={`mx-auto flex ${width} flex-wrap items-end justify-between gap-3 px-5 pb-5 pt-5 sm:gap-4 sm:px-8 sm:pb-8 sm:pt-10`}>
        <div className="min-w-0">
          {eyebrow && <p className="text-[11px] uppercase tracking-[0.3em] text-gold sm:text-xs">{eyebrow}</p>}
          <h1 className="mt-1 font-display text-xl uppercase tracking-[0.12em] sm:mt-2 sm:text-3xl">{title}</h1>
          {description && <p className="mt-1.5 max-w-xl text-[13px] leading-snug text-paper/70 sm:mt-2 sm:text-sm">{description}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}
