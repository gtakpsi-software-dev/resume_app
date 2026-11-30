import { StarIcon } from "@heroicons/react/24/outline";
import { StarIcon as StarSolid } from "@heroicons/react/24/solid";

const FILLED = "text-gold-bright stroke-gold-deep [stroke-width:1]";

export function StarCorner({ star, name, inline = false, className = "" }) {
  const { starred, busy, onToggle } = star;
  const hidden = starred
    ? "pointer-events-auto"
    : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100";
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      aria-pressed={starred}
      aria-label={starred ? `Unstar ${name}` : `Star ${name}`}
      title={starred ? "Starred" : "Star"}
      className={`${inline ? "relative" : "absolute"} flex h-11 w-11 items-center justify-center rounded-full text-muted transition hover:text-gold-deep group-hover:-translate-y-0.5 ${hidden} ${className}`}
    >
      {starred ? <StarSolid className={`h-5 w-5 ${FILLED}`} /> : <StarIcon className="h-5 w-5" />}
    </button>
  );
}

export function StarButton({ star, name }) {
  const { starred, busy, onToggle } = star;
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      aria-pressed={starred}
      aria-label={starred ? `Unstar ${name}` : `Star ${name}`}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm transition-colors disabled:opacity-60 ${
        starred ? "text-gold-deep hover:bg-gold-soft" : "text-ink-soft hover:bg-mist hover:text-ink"
      }`}
    >
      {starred ? <StarSolid className={`h-5 w-5 ${FILLED}`} /> : <StarIcon className="h-5 w-5" />}
      {starred ? "Starred" : "Star"}
    </button>
  );
}

export function StarredFilter({ on, onToggle }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={`flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs uppercase tracking-[0.14em] transition-colors max-sm:min-h-11 ${
        on ? "border-navy bg-navy text-paper" : "border-line bg-paper text-ink hover:border-navy"
      }`}
    >
      <StarSolid className={`h-3.5 w-3.5 ${on ? "text-gold-bright" : "text-gold"}`} />
      Starred
    </button>
  );
}
