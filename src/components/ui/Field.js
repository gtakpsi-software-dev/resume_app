import { ChevronDownIcon } from "@heroicons/react/20/solid";

const control =
  "block w-full appearance-none rounded-2xl border border-line bg-paper bg-clip-padding text-base text-ink shadow-none transition-colors placeholder:text-muted/70 hover:border-muted/50 focus:border-navy focus:outline-none focus:ring-2 focus:ring-gold-bright/30 disabled:cursor-not-allowed disabled:bg-mist disabled:opacity-70";

export const inputClass = `${control} h-12 px-4`;

export function Label({ htmlFor, children, hint }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-3 text-sm text-ink-soft">
      <span className="min-w-0">{children}</span>
      {hint && <span className="shrink-0 text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Input({ className = "", ...props }) {
  return <input className={`${inputClass} ${className}`} {...props} />;
}

export function Textarea({ className = "", ...props }) {
  return <textarea className={`${control} min-h-24 resize-y px-4 py-3 leading-relaxed ${className}`} {...props} />;
}

export function Select({ className = "", children, ...props }) {
  return (
    <div className={`relative ${className}`}>
      <select className={`${inputClass} truncate pr-11`} {...props}>
        {children}
      </select>
      <ChevronDownIcon aria-hidden className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
    </div>
  );
}

export function PillSelect({ className = "", children, ...props }) {
  return (
    <div className={`relative shrink-0 ${className}`}>
      <select
        className="min-h-11 appearance-none rounded-full border border-line bg-paper py-2 pl-4 pr-9 text-base text-ink-soft sm:min-h-0 sm:text-xs shadow-none transition-colors hover:border-navy focus:border-navy focus:outline-none focus:ring-2 focus:ring-gold-bright/30"
        {...props}
      >
        {children}
      </select>
      <ChevronDownIcon aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
    </div>
  );
}
