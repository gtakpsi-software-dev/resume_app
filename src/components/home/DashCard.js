import Link from "next/link";

export default function DashCard({ eyebrow, title, action, children }) {
  return (
    <section className="flex flex-col rounded-[30px] border border-line bg-paper p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && <p className="font-display text-[0.7rem] uppercase tracking-[0.24em] text-gold-deep">{eyebrow}</p>}
          <h2 className="mt-1 font-display text-lg uppercase tracking-[0.1em] text-ink">{title}</h2>
        </div>
        {action && (
          <Link href={action.href} className="shrink-0 text-xs uppercase tracking-[0.16em] text-navy underline-offset-4 hover:underline">
            {action.label} &rarr;
          </Link>
        )}
      </div>
      <div className="mt-5 flex-1">{children}</div>
    </section>
  );
}

export function Stat({ value, label, tone = "text-ink" }) {
  return (
    <div className="rounded-2xl bg-mist px-4 py-3">
      <p className={`font-display text-2xl leading-none ${tone}`}>{value}</p>
      <p className="mt-1.5 text-xs text-muted">{label}</p>
    </div>
  );
}
