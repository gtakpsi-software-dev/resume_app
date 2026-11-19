const { Alumni, AlumniSubmission } = require('../models');
const { INDUSTRIES } = require('../utils/alumniNormalize');

const STOPWORDS = new Set(['a', 'an', 'and', 'the', 'of', 'in', 'for', 'with', 'at', 'to', 'on', 'or']);

const PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 100;

const fold = (value) => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const isWordChar = (c) => /[\p{L}\p{N}+#]/u.test(c);

const trimToken = (token) => {
  let start = 0;
  let end = token.length;
  while (start < end && !isWordChar(token[start])) start += 1;
  while (end > start && !isWordChar(token[end - 1])) end -= 1;
  return token.slice(start, end);
};

const tokenize = (q) =>
  fold(q)
    .split(/\s+/)
    .map(trimToken)
    .filter((t) => t && !STOPWORDS.has(t));

const words = (value) => fold(value).split(/[\s,/&()-]+/).filter(Boolean);

const listParam = (value) => new Set(String(value || '').split(',').map((v) => v.trim()).filter(Boolean));

const intParam = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n >= 0 ? Math.min(n, max) : fallback;
};

const decadeOf = (year) => (year ? `${Math.floor(year / 10) * 10}s` : null);

const classLabel = (a) => {
  if (a.graduation?.year) return `Class of ${a.graduation.year}`;
  if (a.pledgeClass?.year) return `Pledged ${[a.pledgeClass.term, a.pledgeClass.year].filter(Boolean).join(' ')}`;
  return '';
};

const score = (fields, tokens) => {
  let total = 0;
  for (const token of tokens) {
    const hit = fields.find((f) => f.words.some((w) => w.startsWith(token)));
    if (!hit) return 0;
    total += hit.weight;
  }
  return total;
};

const prepare = (a) => {
  const year = a.graduation?.year || a.pledgeClass?.year || null;
  const label = classLabel(a);
  return {
    archived: Boolean(a.archivedAt),
    deceased: a.status === 'deceased',
    sortYear: year,
    contact: { email: a.email || null, phone: a.phone || null },
    editorOnly: { status: a.status, possibleDuplicate: a.possibleDuplicate },
    view: {
      id: String(a._id),
      name: a.name,
      industry: a.industry || null,
      company: a.company || null,
      position: a.position || null,
      classLabel: label,
      classYear: a.graduation?.year || null,
      decade: decadeOf(year),
      major: a.major || null,
      location: [a.city, a.region].filter(Boolean).join(', ') || null,
      region: a.region || null,
      linkedin: a.linkedin || null,
      chapterRoles: a.chapterRoles || null,
      hasContact: Boolean(a.email || a.phone),
    },
    fields: [
      { weight: 5, words: words(a.name) },
      { weight: 4, words: words(a.company) },
      { weight: 3, words: [...words(a.position), ...words(a.industry)] },
      { weight: 2, words: [...words(a.major), ...words(a.chapterRoles)] },
      { weight: 1, words: [...words(a.city), ...words(a.region), ...words(label)] },
    ],
  };
};

let directory = { stamp: null, entries: null };

const loadDirectory = async () => {
  const [latest, total] = await Promise.all([
    Alumni.findOne().sort({ updatedAt: -1 }).select('updatedAt').lean(),
    Alumni.estimatedDocumentCount(),
  ]);
  const stamp = `${latest?.updatedAt?.getTime() || 0}:${total}`;
  if (directory.stamp !== stamp) {
    const entries = Alumni.find()
      .select('-industryRaw -majorRaw -importKey -resume')
      .lean()
      .then((docs) => docs.map(prepare));
    directory = { stamp, entries };
  }
  try {
    return await directory.entries;
  } catch (error) {
    directory = { stamp: null, entries: null };
    throw error;
  }
};

const listAlumni = async (req, res) => {
  try {
    const canEdit = req.user.canEditAlumni;
    const canSeeContact = canEdit || process.env.ALUMNI_CONTACT_ACCESS === 'members';
    const archived = canEdit && req.query.view === 'archived';
    const q = String(req.query.q || '').trim().slice(0, 200);
    const tokens = tokenize(q);
    const filters = {
      industry: listParam(req.query.industry),
      location: listParam(req.query.location),
      decade: listParam(req.query.decade),
    };
    const sort = ['relevance', 'name', 'class'].includes(req.query.sort) ? req.query.sort : q ? 'relevance' : 'name';

    const visible = (await loadDirectory()).filter((e) => e.archived === archived && (canEdit || !e.deceased));
    const matched = visible
      .map((entry) => ({ entry, view: entry.view, score: tokens.length ? score(entry.fields, tokens) : 0 }))
      .filter((m) => !tokens.length || m.score > 0);

    const passes = ({ view }, except) =>
      (except === 'industry' || !filters.industry.size || filters.industry.has(view.industry)) &&
      (except === 'location' || !filters.location.size || filters.location.has(view.region)) &&
      (except === 'decade' || !filters.decade.size || filters.decade.has(view.decade));

    const countBy = (key, except) => {
      const counts = new Map();
      matched.filter((m) => passes(m, except)).forEach(({ view }) => view[key] && counts.set(view[key], (counts.get(view[key]) || 0) + 1));
      return [...counts].map(([value, count]) => ({ value, count }));
    };

    const byCount = (a, b) => b.count - a.count || a.value.localeCompare(b.value);
    const facets = {
      industries: countBy('industry', 'industry').sort(byCount),
      locations: countBy('region', 'location').sort(byCount),
      decades: countBy('decade', 'decade').sort((a, b) => b.value.localeCompare(a.value)),
    };

    const byName = (a, b) => a.view.name.localeCompare(b.view.name);
    const sorters = {
      relevance: (a, b) => b.score - a.score || byName(a, b),
      name: byName,
      class: (a, b) => (b.entry.sortYear || 0) - (a.entry.sortYear || 0) || byName(a, b),
    };

    const limit = intParam(req.query.limit, PAGE_SIZE, MAX_PAGE_SIZE) || PAGE_SIZE;
    const offset = intParam(req.query.offset, 0, Number.MAX_SAFE_INTEGER);
    const results = matched.filter((m) => passes(m)).sort(sorters[sort]);
    const data = results.slice(offset, offset + limit).map(({ entry, view }) => ({
      ...view,
      ...(canSeeContact && entry.contact),
      ...(canEdit && entry.editorOnly),
    }));

    res.status(200).json({
      error: false,
      count: results.length,
      canSeeContact,
      canEdit,
      ...(canEdit && {
        industryOptions: INDUSTRIES,
        pendingUpdates: await AlumniSubmission.countDocuments({ status: 'pending' }),
      }),
      data,
      facets,
    });
  } catch (error) {
    console.error('List alumni error:', error);
    res.status(500).json({ error: true, message: 'Error loading alumni.' });
  }
};

module.exports = { listAlumni };
