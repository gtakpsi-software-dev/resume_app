import Avatar from "@/components/ui/Avatar";
import { typeLabel } from "@/lib/feedbackRubric";

export default function BrothersMet({ brothers, title = "Brothers you met" }) {
  return (
    <section className="rounded-[30px] border border-line bg-paper p-6">
      <h3 className="font-display text-xs uppercase tracking-[0.2em] text-muted">{title}</h3>
      {brothers?.length ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {brothers.map((b) => (
            <li key={b.id} className="flex items-center gap-3">
              <Avatar name={b.name} photoUrl={b.photoUrl} size="sm" />
              <span className="min-w-0">
                <span className="block truncate text-sm text-ink">{b.name}</span>
                <span className="block text-xs text-muted">{b.types.map(typeLabel).join(" · ")}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">No 1:1s logged by brothers yet.</p>
      )}
    </section>
  );
}
