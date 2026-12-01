export const NODE_W = 156;
export const NODE_H = 76;
const DOT = 14;
const SMALL_W = 64;
const SMALL_H = 40;
const GAP_X = 20;
const LEVEL_H = NODE_H + 60;
const COMPONENT_GAP = 72;
const LABEL_H = 64;
const SINGLES_LABEL_H = 40;
const SINGLES_PER_ROW = 6;
const FAMILY_GAP_X = 140;
const FAMILY_GAP_Y = 120;
const ROW_MAX_W = 2800;
export const NO_FAMILY = "No family yet";

const order = (a, b) =>
  (a.pledgeClass?.year || 9999) - (b.pledgeClass?.year || 9999) ||
  (a.pledgeClass?.term === "Spring" ? 0 : 1) - (b.pledgeClass?.term === "Spring" ? 0 : 1) ||
  String(a.name || "").localeCompare(String(b.name || ""));

const majority = (keys, byKey) => {
  const counts = new Map();
  keys.forEach((key) => {
    const family = byKey.get(key)?.family;
    if (family) counts.set(family, (counts.get(family) || 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || NO_FAMILY;
};

const subtreeKeys = (root, children) => {
  const keys = [];
  const stack = [root];
  const seen = new Set();
  while (stack.length) {
    const key = stack.pop();
    if (seen.has(key)) continue;
    seen.add(key);
    keys.push(key);
    (children.get(key) || []).forEach((k) => stack.push(k));
  }
  return keys;
};

const layoutComponent = (root, children, byKey) => {
  const positions = new Map();
  let cursor = 0;
  let depthMax = 0;
  const place = (key, depth, trail) => {
    depthMax = Math.max(depthMax, depth);
    const kids = (children.get(key) || []).filter((k) => !trail.has(k)).sort((a, b) => order(byKey.get(a), byKey.get(b)));
    if (!kids.length) {
      positions.set(key, { x: cursor, y: depth * LEVEL_H });
      cursor += NODE_W + GAP_X;
      return;
    }
    const next = new Set(trail).add(key);
    kids.forEach((k) => place(k, depth + 1, next));
    const first = positions.get(kids[0]);
    const last = positions.get(kids[kids.length - 1]);
    positions.set(key, { x: (first.x + last.x) / 2, y: depth * LEVEL_H });
  };
  place(root, 0, new Set());
  return { positions, width: Math.max(NODE_W, cursor - GAP_X), height: depthMax * LEVEL_H + NODE_H };
};

const layoutFamily = (name, roots, children, byKey) => {
  const trees = roots.filter((r) => (children.get(r) || []).length);
  const singles = roots.filter((r) => !(children.get(r) || []).length).sort((a, b) => order(byKey.get(a), byKey.get(b)));
  const positions = new Map();
  const components = [];
  let x = 0;
  let treesH = 0;
  trees
    .map((root) => ({ root, ...layoutComponent(root, children, byKey) }))
    .sort((a, b) => b.positions.size - a.positions.size)
    .forEach((tree) => {
      tree.positions.forEach((p, key) => positions.set(key, { x: p.x + x, y: p.y + LABEL_H }));
      components.push({ keys: [...tree.positions.keys()], box: { x, y: LABEL_H, w: tree.width, h: tree.height } });
      x += tree.width + COMPONENT_GAP;
      treesH = Math.max(treesH, tree.height);
    });
  const treesW = Math.max(0, x - COMPONENT_GAP);
  let singlesTop = trees.length ? LABEL_H + treesH + FAMILY_GAP_Y / 2 : LABEL_H;
  const singlesLabel = trees.length && singles.length ? { x: 0, y: singlesTop } : null;
  if (singlesLabel) singlesTop += SINGLES_LABEL_H;
  singles.forEach((key, i) => {
    const col = i % SINGLES_PER_ROW;
    const row = Math.floor(i / SINGLES_PER_ROW);
    const p = { x: col * (NODE_W + GAP_X), y: singlesTop + row * (NODE_H + GAP_X) };
    positions.set(key, p);
    components.push({ keys: [key], box: { x: p.x, y: p.y, w: NODE_W, h: NODE_H } });
  });
  const singlesW = singles.length ? Math.min(singles.length, SINGLES_PER_ROW) * (NODE_W + GAP_X) - GAP_X : 0;
  const singlesH = singles.length ? Math.ceil(singles.length / SINGLES_PER_ROW) * (NODE_H + GAP_X) - GAP_X : 0;
  const w = Math.max(treesW, singlesW, NODE_W * 2);
  const h = singles.length ? singlesTop + singlesH : LABEL_H + treesH;
  return { name, positions, components, singlesLabel, w, h };
};

export function layoutTree(nodes) {
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const children = new Map();
  nodes.forEach((n) => {
    if (n.parent && byKey.has(n.parent)) children.set(n.parent, [...(children.get(n.parent) || []), n.key]);
  });
  const roots = nodes.filter((n) => !n.parent || !byKey.has(n.parent)).map((n) => n.key);
  const familyOfRoot = new Map(roots.map((root) => [root, majority(subtreeKeys(root, children), byKey)]));
  const familyNames = [...new Set(familyOfRoot.values())];
  const families = familyNames
    .map((name) => layoutFamily(name, roots.filter((r) => familyOfRoot.get(r) === name), children, byKey))
    .sort((a, b) => (a.name === NO_FAMILY) - (b.name === NO_FAMILY) || b.positions.size - a.positions.size || a.name.localeCompare(b.name));

  const positions = new Map();
  const componentBoxes = new Map();
  const familyBoxes = [];
  const labels = [];
  let x = 0;
  let y = 0;
  let rowH = 0;
  let width = 0;
  families.forEach((family) => {
    if (x > 0 && x + family.w > ROW_MAX_W) {
      x = 0;
      y += rowH + FAMILY_GAP_Y;
      rowH = 0;
    }
    family.positions.forEach((p, key) => positions.set(key, { x: p.x + x, y: p.y + y }));
    family.components.forEach((c) => {
      const box = { x: c.box.x + x, y: c.box.y + y, w: c.box.w, h: c.box.h };
      c.keys.forEach((key) => componentBoxes.set(key, box));
    });
    familyBoxes.push({ name: family.name, x, y, w: family.w, h: family.h });
    labels.push({ text: family.name, x, y, kind: "family" });
    if (family.singlesLabel) labels.push({ text: "Not linked yet", x: family.singlesLabel.x + x, y: family.singlesLabel.y + y, kind: "sub" });
    x += family.w + FAMILY_GAP_X;
    width = Math.max(width, x - FAMILY_GAP_X);
    rowH = Math.max(rowH, family.h);
  });

  const edges = nodes.filter((n) => n.parent && positions.has(n.parent) && positions.has(n.key)).map((n) => ({ from: n.parent, to: n.key }));
  return { positions, edges, familyBoxes, labels, componentBoxes, children, width, height: y + rowH };
}

export function shapeOf(node, dot) {
  const [w, h] = dot ? [DOT, DOT] : node.anonymous ? [SMALL_W, SMALL_H] : [NODE_W, NODE_H];
  return { w, h, dx: (NODE_W - w) / 2, dy: (NODE_H - h) / 2 };
}

export function lineOf(key, nodes) {
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const keys = new Set();
  let current = byKey.get(key);
  while (current && !keys.has(current.key)) {
    keys.add(current.key);
    current = current.parent ? byKey.get(current.parent) : null;
  }
  const stack = [key];
  while (stack.length) {
    const next = stack.pop();
    nodes.filter((n) => n.parent === next && !keys.has(n.key)).forEach((n) => {
      keys.add(n.key);
      stack.push(n.key);
    });
  }
  return keys;
}
