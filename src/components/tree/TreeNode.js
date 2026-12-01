import { shapeOf } from "@/lib/treeLayout";
import { pledgeClassLabel } from "@/lib/pledgeClass";

export const STYLES = {
  brother: { box: "border-navy bg-white", tag: "bg-navy text-paper", label: "Brother" },
  pledge: { box: "border-[#3d7fb0] bg-[#eef5fb]", tag: "bg-[#3d7fb0] text-white", label: "Pledge" },
  alum: { box: "border-gold bg-[#fbf8ef]", tag: "bg-gold text-navy-deep", label: "Alum" },
  former: { box: "border-dashed border-[#b8b8b8] bg-[#f2f2f2] text-[#7a7a7a]", tag: "bg-[#e3e3e3] text-[#666]", label: "Former" },
};

export default function TreeNode({ node, x, y, dot, me, match, dim, onOpen }) {
  const style = STYLES[node.type] || STYLES.brother;
  const name = node.name || "Former member";
  const pc = pledgeClassLabel(node.pledgeClass);
  const shape = shapeOf(node, dot);
  const ring = match ? "ring-4 ring-gold-bright/70" : me ? "ring-4 ring-gold/50" : "";
  const fade = dim ? "opacity-25" : "";
  const box = { left: x + shape.dx, top: y + shape.dy, width: shape.w, height: shape.h };
  const label = `${name}${pc ? `, PC ${pc}` : ""}, ${style.label.toLowerCase()}`;

  if (dot) {
    return (
      <button
        type="button"
        data-node={node.key}
        onClick={() => onOpen(node)}
        aria-label={label}
        className={`hit absolute rounded-full border-[1.5px] ${style.box} ${ring} ${fade} transition-opacity`}
        style={box}
      />
    );
  }

  if (node.anonymous) {
    return (
      <button
        type="button"
        data-node={node.key}
        onClick={() => onOpen(node)}
        aria-label="Former member"
        title={node.name || undefined}
        className={`absolute flex items-center justify-center rounded-xl border-[1.5px] text-[10px] uppercase tracking-[0.12em] ${style.box} ${ring} ${fade} transition-opacity hover:shadow-md`}
        style={box}
      >
        Former
      </button>
    );
  }

  return (
    <button
      type="button"
      data-node={node.key}
      onClick={() => onOpen(node)}
      aria-label={label}
      className={`absolute flex cursor-pointer flex-col items-center justify-center rounded-2xl border-[1.5px] px-2 text-center leading-tight transition-opacity hover:shadow-md ${style.box} ${ring} ${fade}`}
      style={box}
    >
      <span className={`line-clamp-2 text-[13px] ${node.type === "former" ? "font-medium" : "font-semibold text-ink"}`}>{name}</span>
      <span className="mt-0.5 line-clamp-1 max-w-full text-[11px] text-muted">
        {[pc && `PC ${pc}`, node.type === "alum" ? node.detail : null].filter(Boolean).join(" · ") || node.detail || ""}
      </span>
      <span className={`mt-1 rounded-full px-2 py-px text-[9.5px] uppercase tracking-[0.12em] ${style.tag}`}>{me ? "You" : style.label}</span>
    </button>
  );
}
