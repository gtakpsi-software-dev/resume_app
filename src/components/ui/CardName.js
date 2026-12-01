export default function CardName({ name, reserve = "", reserveBoth = false }) {
  const [first, ...rest] = String(name || "").trim().split(/\s+/);
  const full = [first, ...rest].join(" ");
  return (
    <h3 title={full} className="h-10 font-display text-base uppercase leading-tight tracking-[0.08em] text-ink">
      <span className={`block truncate ${reserve}`}>{first}</span>
      {rest.length > 0 && <span className={`block truncate ${reserveBoth ? reserve : ""}`}>{rest.join(" ")}</span>}
    </h3>
  );
}
