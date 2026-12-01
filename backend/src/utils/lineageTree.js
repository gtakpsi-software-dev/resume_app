const { User, Alumni, Lineage } = require('../models');
const { fullName, pc } = require('./bigs');

const MAX_ANCESTORS = 3;
const CACHE_MS = 30 * 1000;
const keyOf = (kind, id) => `${kind}:${id}`;
const isAdmin = (viewer) => viewer?.role === 'admin';
const canSeeDeceased = (viewer) => Boolean(viewer?.canEditAlumni);

const userType = (user) => {
  if (!user.isActive) return 'former';
  return user.role === 'pledge' ? 'pledge' : 'brother';
};

const userNode = (user) => ({
  key: keyOf('user', user._id),
  kind: 'user',
  id: String(user._id),
  type: userType(user),
  name: fullName(user),
  altName: user.altName || null,
  pledgeClass: pc(user.pledgeClass) || null,
  family: user.directory?.family || null,
  detail: user.isActive ? user.directory?.status || null : 'No longer a member',
  big: user.big?.status === 'confirmed' ? user.big : null,
});

const alumNode = (alum) => ({
  key: keyOf('alumni', alum._id),
  kind: 'alumni',
  id: String(alum._id),
  type: 'alum',
  name: fullName(alum),
  altName: alum.altName || null,
  pledgeClass: pc(alum.pledgeClass) || null,
  family: alum.family || null,
  detail: [alum.position, alum.company].filter(Boolean).join(' at ') || 'Alum',
  big: alum.big?.kind ? alum.big : null,
});

const lineageNode = (record, viewer) => {
  const anonymous = record.displayMode === 'anonymous';
  const showName = !anonymous || isAdmin(viewer);
  return {
    key: keyOf('lineage', record._id),
    kind: 'lineage',
    id: String(record._id),
    type: 'former',
    name: showName ? record.name : null,
    anonymous,
    altName: null,
    pledgeClass: showName ? pc(record.pledgeClass) || null : null,
    family: record.family || null,
    detail: 'No longer a member',
    big: record.big?.kind ? record.big : null,
  };
};

const placeholder = (ref, hidden) => ({
  key: keyOf(ref.kind, ref.id),
  kind: ref.kind,
  id: String(ref.id),
  type: 'former',
  name: hidden ? null : ref.name || null,
  anonymous: hidden || !ref.name,
  altName: null,
  pledgeClass: hidden ? null : pc(ref.pledgeClass) || null,
  family: null,
  detail: 'No longer a member',
  big: null,
  missing: true,
});

const ALUM_FIELDS = 'name firstName lastName altName pledgeClass company position family big status';

const loadGraph = async (viewer) => {
  const users = await User.find({ $or: [{ role: { $in: ['brother', 'admin'] } }, { role: 'pledge', isActive: true }] })
    .select('firstName lastName altName role isActive pledgeClass directory.family directory.status big')
    .lean();
  const allLineage = await Lineage.find().select('name pledgeClass family displayMode approved big').lean();
  const lineage = allLineage.filter((l) => l.approved);
  const anonymous = new Set(allLineage.filter((l) => l.displayMode === 'anonymous').map((l) => String(l._id)));
  const referencedAlumni = [...users, ...lineage].filter((d) => d.big?.kind === 'alumni').map((d) => d.big.id);
  const alumni = await Alumni.find({ archivedAt: null, $or: [{ 'big.kind': { $exists: true } }, { _id: { $in: referencedAlumni } }] })
    .select(ALUM_FIELDS)
    .lean();
  const moreAlumni = alumni.filter((a) => a.big?.kind === 'alumni').map((a) => a.big.id);
  const extra = moreAlumni.length
    ? await Alumni.find({ archivedAt: null, _id: { $in: moreAlumni, $nin: alumni.map((a) => a._id) } })
        .select(ALUM_FIELDS)
        .lean()
    : [];
  const deceased = new Set(
    [...alumni, ...extra].filter((a) => a.status === 'deceased' && !canSeeDeceased(viewer)).map((a) => keyOf('alumni', a._id))
  );

  const nodes = new Map();
  users.forEach((u) => nodes.set(keyOf('user', u._id), userNode(u)));
  [...alumni, ...extra]
    .filter((a) => !deceased.has(keyOf('alumni', a._id)))
    .forEach((a) => nodes.set(keyOf('alumni', a._id), alumNode(a)));
  lineage.forEach((l) => nodes.set(keyOf('lineage', l._id), lineageNode(l, viewer)));

  const parents = new Map();
  [...nodes.values()].forEach((node) => {
    if (!node.big) return;
    const parentKey = keyOf(node.big.kind, node.big.id);
    const hidden = deceased.has(parentKey) || (node.big.kind === 'lineage' && anonymous.has(String(node.big.id)) && !isAdmin(viewer));
    if (!nodes.has(parentKey)) nodes.set(parentKey, placeholder(node.big, hidden));
    parents.set(node.key, parentKey);
  });

  const children = new Map();
  parents.forEach((parent, child) => children.set(parent, [...(children.get(parent) || []), child]));
  return { nodes, parents, children, hidden: deceased };
};

let cache = { expires: 0, graphs: new Map() };

const clearTreeCache = () => {
  cache = { expires: 0, graphs: new Map() };
};

const viewKey = (viewer) => `${isAdmin(viewer) ? 'admin' : 'member'}:${canSeeDeceased(viewer) ? 'editor' : 'reader'}`;

const graphFor = (viewer) => {
  if (cache.expires <= Date.now()) cache = { expires: Date.now() + CACHE_MS, graphs: new Map() };
  const { graphs } = cache;
  const key = viewKey(viewer);
  if (!graphs.has(key)) {
    const loading = loadGraph(viewer);
    graphs.set(key, loading);
    loading.catch(() => graphs.delete(key));
  }
  return graphs.get(key);
};

const componentFamily = (graph, startKey) => {
  const seen = new Set([startKey]);
  const queue = [startKey];
  const counts = new Map();
  while (queue.length) {
    const key = queue.shift();
    const family = graph.nodes.get(key)?.family;
    if (family) counts.set(family, (counts.get(family) || 0) + 1);
    [graph.parents.get(key), ...(graph.children.get(key) || [])].filter(Boolean).forEach((next) => {
      if (seen.has(next)) return;
      seen.add(next);
      queue.push(next);
    });
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
};

const presentNode = ({ big, ...node }, parent) => ({ ...node, parent: parent || null });

const treeFor = async (viewer) => {
  const graph = await graphFor(viewer);
  const nodes = [...graph.nodes.values()].map((node) => presentNode(node, graph.parents.get(node.key)));
  return { nodes, me: viewer ? keyOf('user', viewer.id) : null };
};

const brief = (node) =>
  node && {
    key: node.key,
    kind: node.kind,
    id: node.id,
    type: node.type,
    name: node.name,
    anonymous: Boolean(node.anonymous),
    pledgeClass: node.pledgeClass,
    detail: node.detail,
  };

const lineageFor = async (viewer, kind, id) => {
  const graph = await graphFor(viewer);
  const key = keyOf(kind, id);
  const node = graph.nodes.get(key);
  if (!node || graph.hidden.has(key)) return null;
  const ancestors = [];
  let parent = graph.parents.get(key);
  while (parent && ancestors.length < MAX_ANCESTORS) {
    ancestors.push(brief(graph.nodes.get(parent)));
    parent = graph.parents.get(parent);
  }
  const littles = (graph.children.get(key) || []).map((k) => brief(graph.nodes.get(k))).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return {
    person: brief(node),
    family: node.family || componentFamily(graph, key),
    ancestors,
    littles,
  };
};

module.exports = { treeFor, lineageFor, keyOf, clearTreeCache };
