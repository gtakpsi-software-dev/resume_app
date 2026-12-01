"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { MinusIcon, PlusIcon, ArrowsPointingOutIcon } from "@heroicons/react/24/outline";
import { NODE_H, NODE_W, layoutTree, lineOf, shapeOf } from "@/lib/treeLayout";
import TreeNode from "./TreeNode";

const MIN_K = 0.08;
const MAX_K = 2;
const PAD = 48;
const DRAG_SLOP = 6;
const ANIMATE_MS = 550;
const READABLE_K = 0.5;
const PERSON_K = 1;
const HOME_K = 0.8;
const GROUP_MIN_K = 0.6;

const clamp = (k) => Math.min(MAX_K, Math.max(MIN_K, k));

const elbow = (a, aShape, b, bShape) => {
  const x1 = a.x + NODE_W / 2;
  const x2 = b.x + NODE_W / 2;
  const mid = (a.y + NODE_H + b.y) / 2;
  return `M${x1} ${a.y + aShape.dy + aShape.h} V${mid} H${x2} V${b.y + bShape.dy}`;
};

const boundsOf = (points) => {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) + NODE_W - x, h: Math.max(...ys) + NODE_H - y };
};

const sizeOf = (el) => {
  const rect = el?.getBoundingClientRect();
  return rect && rect.width > 0 && rect.height > 0 ? rect : null;
};

const scaleFor = (box, rect, maxK) => clamp(Math.min((rect.width - PAD * 2) / Math.max(box.w, 1), (rect.height - PAD * 2) / Math.max(box.h, 1), maxK));

const DOT_TYPES = new Set(["alum", "former"]);

const FamilyTree = forwardRef(function FamilyTree({ nodes, view, me, start, matches, onOpen }, ref) {
  const layout = useMemo(() => layoutTree(nodes), [nodes]);
  const byKey = useMemo(() => new Map(nodes.map((n) => [n.key, n])), [nodes]);
  const viewport = useRef(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, k: 0.6 });
  const [animating, setAnimating] = useState(false);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const moved = useRef(false);
  const settled = useRef(false);

  const mine = useMemo(() => (view === "mine" && me ? lineOf(me, nodes) : null), [view, me, nodes]);

  const moveTo = useCallback((next) => {
    settled.current = true;
    setAnimating(true);
    setTransform(next);
    window.setTimeout(() => setAnimating(false), ANIMATE_MS);
  }, []);

  const frame = useCallback(
    (box, maxK = 1.1) => {
      const rect = sizeOf(viewport.current);
      if (!rect || !box) return;
      const k = scaleFor(box, rect, maxK);
      moveTo({ k, x: rect.width / 2 - (box.x + box.w / 2) * k, y: rect.height / 2 - (box.y + box.h / 2) * k });
    },
    [moveTo]
  );

  const centerOn = useCallback(
    (p, k) => {
      const rect = sizeOf(viewport.current);
      if (!rect) return;
      moveTo({ k, x: rect.width / 2 - (p.x + NODE_W / 2) * k, y: rect.height / 2 - (p.y + NODE_H / 2) * k });
    },
    [moveTo]
  );

  const fit = useCallback(() => frame({ x: 0, y: 0, w: layout.width, h: layout.height }, 0.9), [frame, layout]);

  const focusKeys = useCallback(
    (keys) => {
      const points = keys.map((key) => layout.positions.get(key)).filter(Boolean);
      const rect = sizeOf(viewport.current);
      if (!points.length || !rect) return false;
      const box = boundsOf(points);
      if (points.length > 1 && scaleFor(box, rect, PERSON_K) >= GROUP_MIN_K) frame(box, PERSON_K);
      else centerOn(points[0], PERSON_K);
      return true;
    },
    [layout, frame, centerOn]
  );

  const focusKey = useCallback((key) => focusKeys([key]), [focusKeys]);

  const familyBox = useCallback(
    (name) => layout.familyBoxes.find((f) => f.name.toLowerCase() === String(name || "").toLowerCase()),
    [layout]
  );

  const focusFamily = useCallback(
    (name) => {
      const box = familyBox(name);
      if (!box) return false;
      frame(box, 1);
      return true;
    },
    [frame, familyBox]
  );

  const firstView = useCallback(() => {
    const rect = sizeOf(viewport.current);
    if (!rect) return;
    if (start && layout.positions.has(start)) {
      focusKey(start);
      return;
    }
    const all = { x: 0, y: 0, w: layout.width, h: layout.height };
    if (!me || !layout.positions.has(me) || scaleFor(all, rect, 0.9) >= READABLE_K) {
      fit();
      return;
    }
    const home = familyBox(byKey.get(me)?.family);
    if (home && scaleFor(home, rect, 1) >= READABLE_K) frame(home, 1);
    else centerOn(layout.positions.get(me), HOME_K);
  }, [start, me, layout, byKey, familyBox, focusKey, frame, fit, centerOn]);

  useImperativeHandle(ref, () => ({ fit, focusKey, focusKeys, focusFamily }), [fit, focusKey, focusKeys, focusFamily]);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(() => {
      if (!settled.current) firstView();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [firstView]);

  const zoomAt = useCallback((factor, cx, cy) => {
    settled.current = true;
    setTransform((t) => {
      const k = clamp(t.k * factor);
      const ratio = k / t.k;
      return { k, x: cx - (cx - t.x) * ratio, y: cy - (cy - t.y) * ratio };
    });
  }, []);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const local = (e) => {
    const rect = viewport.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e) => {
    pointers.current.set(e.pointerId, local(e));
    moved.current = false;
    settled.current = true;
    setAnimating(false);
    if (pointers.current.size === 1) gesture.current = { type: "pan", start: local(e), origin: transform };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { type: "pinch", dist: Math.hypot(a.x - b.x, a.y - b.y), origin: transform, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    }
  };

  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, local(e));
    const g = gesture.current;
    if (g.type === "pan") {
      const p = local(e);
      const dx = p.x - g.start.x;
      const dy = p.y - g.start.y;
      if (!moved.current && Math.hypot(dx, dy) < DRAG_SLOP) return;
      if (!moved.current) viewport.current.setPointerCapture?.(e.pointerId);
      moved.current = true;
      setTransform({ ...g.origin, x: g.origin.x + dx, y: g.origin.y + dy });
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const k = clamp(g.origin.k * (dist / g.dist));
      const ratio = k / g.origin.k;
      moved.current = true;
      setTransform({ k, x: g.mid.x - (g.mid.x - g.origin.x) * ratio, y: g.mid.y - (g.mid.y - g.origin.y) * ratio });
    }
  };

  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 1) {
      const [p] = [...pointers.current.values()];
      gesture.current = { type: "pan", start: p, origin: transform };
    } else if (!pointers.current.size) gesture.current = null;
  };

  const onClickCapture = (e) => {
    if (moved.current) {
      e.stopPropagation();
      e.preventDefault();
      moved.current = false;
    }
  };

  const center = () => {
    const rect = viewport.current.getBoundingClientRect();
    return [rect.width / 2, rect.height / 2];
  };

  const dotted = (key) => view === "active" && DOT_TYPES.has(byKey.get(key)?.type);

  const control = "flex h-11 w-11 items-center justify-center rounded-full border border-line bg-paper text-ink shadow-sm hover:border-navy";

  return (
    <div className="absolute inset-0 overflow-hidden bg-mist">
      <div
        ref={viewport}
        className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{
            width: layout.width,
            height: layout.height,
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.k})`,
            transition: animating ? `transform ${ANIMATE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)` : "none",
          }}
        >
          <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width={layout.width} height={layout.height} aria-hidden="true">
            {layout.edges.map((edge) => {
              const dim = mine && !(mine.has(edge.from) && mine.has(edge.to));
              return (
                <path
                  key={`${edge.from}>${edge.to}`}
                  d={elbow(layout.positions.get(edge.from), shapeOf(byKey.get(edge.from), dotted(edge.from)), layout.positions.get(edge.to), shapeOf(byKey.get(edge.to), dotted(edge.to)))}
                  fill="none"
                  stroke={mine && !dim ? "var(--color-gold)" : "#cfc7ad"}
                  strokeWidth={mine && !dim ? 2.5 : 1.5}
                  opacity={dim ? 0.3 : 1}
                />
              );
            })}
          </svg>
          {layout.labels.map((label) => (
            <p
              key={`${label.kind}:${label.text}:${label.x}:${label.y}`}
              className={
                label.kind === "family"
                  ? "absolute whitespace-nowrap font-display text-2xl uppercase tracking-[0.14em] text-navy"
                  : "absolute whitespace-nowrap text-xs uppercase tracking-[0.16em] text-muted"
              }
              style={{ left: label.x, top: label.y }}
            >
              {label.text}
            </p>
          ))}
          {nodes.map((node) => {
            const p = layout.positions.get(node.key);
            if (!p) return null;
            return (
              <TreeNode
                key={node.key}
                node={node}
                x={p.x}
                y={p.y}
                dot={dotted(node.key)}
                me={node.key === me}
                match={matches ? matches.has(node.key) : node.key === start}
                dim={(mine && !mine.has(node.key)) || (matches?.size > 0 && !matches.has(node.key))}
                onOpen={onOpen}
              />
            );
          })}
        </div>
      </div>
      <div className="absolute bottom-4 right-4 flex flex-col gap-2">
        <button type="button" aria-label="Zoom in" className={control} onClick={() => zoomAt(1.25, ...center())}>
          <PlusIcon className="h-5 w-5" />
        </button>
        <button type="button" aria-label="Zoom out" className={control} onClick={() => zoomAt(0.8, ...center())}>
          <MinusIcon className="h-5 w-5" />
        </button>
        <button type="button" aria-label="Show everything" className={control} onClick={fit}>
          <ArrowsPointingOutIcon className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
});

export default FamilyTree;
