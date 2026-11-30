export default function CardName({ name }) {
  const [first, ...rest] = String(name || "").trim().split(/\s+/);
  return (
    <h3 className="font-display text-base uppercase leading-tight tracking-[0.08em] text-ink [overflow-wrap:anywhere]">
      <span className="block">{first}</span>
      {rest.length > 0 && <span className="block">{rest.join(" ")}</span>}
    </h3>
  );
}
