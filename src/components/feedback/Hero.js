export default function Hero({ eyebrow, title, description, children, width = "max-w-6xl" }) {
  return (
    <section className="bg-navy text-paper">
      <div className={`mx-auto flex ${width} flex-wrap items-end justify-between gap-3 px-5 pb-5 pt-5 sm:gap-4 sm:px-8 sm:pb-8 sm:pt-10`}>
        <div className="min-w-0">
          {eyebrow && <p className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold-light sm:text-sm">{eyebrow}</p>}
          <h1 className="mt-1 font-display text-xl uppercase tracking-[0.12em] sm:mt-2 sm:text-3xl">{title}</h1>
          {description && <p className="mt-1.5 max-w-xl text-sm leading-snug text-paper/85 sm:mt-2 sm:text-base">{description}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}
