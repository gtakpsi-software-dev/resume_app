const { Alumni, AlumniSubmission, Star } = require('../models');
const { INDUSTRIES } = require('../utils/alumniNormalize');
const { parseQuery, searchFields, rankAlumni, classLabel } = require('../utils/alumniSearch');
const { queryEmbedding } = require('../utils/alumniEmbedding');
const { isEnabled } = require('../utils/features');

const PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 100;
const CONTACT_RESTRICTED_SETTINGS = new Set(['editors', 'admins']);

const listParam = (value) => new Set(String(value || '').split(',').map((v) => v.trim()).filter(Boolean));

const intParam = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n >= 0 ? Math.min(n, max) : fallback;
};

const decadeOf = (year) => (year ? `${Math.floor(year / 10) * 10}s` : null);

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
      altName: a.altName || null,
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
    embedding: a.embedding?.length ? Float32Array.from(a.embedding) : null,
    fields: searchFields({
      name: [a.name, a.altName].filter(Boolean).join(' '),
      company: a.company,
      position: a.position,
      industry: a.industry,
      major: a.major,
      chapterRoles: a.chapterRoles,
      city: a.city,
      region: a.region,
      classLabel: label,
    }),
  };
};

const isListed = (entry, { archived = false, canEdit = false } = {}) => entry.archived === archived && (canEdit || !entry.deceased);

let directory = { stamp: null, entries: null };

const loadDirectory = async () => {
  const [latest, embedded, total] = await Promise.all([
    Alumni.findOne().sort({ updatedAt: -1 }).select('updatedAt').lean(),
    Alumni.findOne().sort({ embeddedAt: -1 }).select('embeddedAt').lean(),
    Alumni.estimatedDocumentCount(),
  ]);
  const stamp = `${latest?.updatedAt?.getTime() || 0}:${embedded?.embeddedAt?.getTime() || 0}:${total}`;
  if (directory.stamp !== stamp) {
    const entries = Alumni.find()
      .select('-industryRaw -majorRaw -importKey -resume +embedding')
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

const countListedAlumni = async () => (await loadDirectory()).filter((entry) => isListed(entry)).length;

const contactAllowed = (user) => Boolean(user.canEditAlumni) || !CONTACT_RESTRICTED_SETTINGS.has(process.env.ALUMNI_CONTACT_ACCESS);

const alumCard = async (user, id) => {
  const canEdit = Boolean(user.canEditAlumni);
  const canSeeContact = contactAllowed(user);
  const entry = (await loadDirectory()).find((e) => e.view.id === String(id) && isListed(e, { canEdit }));
  if (!entry) return null;
  return { alum: { ...entry.view, ...(canSeeContact && entry.contact), ...(canEdit && entry.editorOnly) }, canSeeContact };
};

const listAlumni = async (req, res) => {
  try {
    const canEdit = req.user.canEditAlumni;
    const canSeeContact = contactAllowed(req.user);
    const archived = canEdit && req.query.view === 'archived';
    const q = String(req.query.q || '').trim().slice(0, 200);
    const terms = parseQuery(q);
    const filters = {
      industry: listParam(req.query.industry),
      location: listParam(req.query.location),
      decade: listParam(req.query.decade),
    };
    const sort = ['relevance', 'starred', 'name', 'class'].includes(req.query.sort) ? req.query.sort : q ? 'relevance' : 'starred';

    const starred = new Set((await Star.distinct('target', { user: req.user.id, kind: 'alum' })).map(String));
    const starredOnly = req.query.starred === '1';
    const visible = (await loadDirectory()).filter(
      (e) => isListed(e, { archived, canEdit }) && (!starredOnly || starred.has(e.view.id))
    );
    const searching = terms.length > 0;
    const ranking = searching && rankAlumni(visible, terms, (await isEnabled('semanticSearch', req.user)) ? await queryEmbedding(q) : null);
    const matched = visible
      .filter((entry) => !searching || ranking.scores.has(entry.view.id))
      .map((entry) => ({ entry, view: entry.view, score: searching ? ranking.scores.get(entry.view.id) : 0 }));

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
    const starredFirst = (a, b) => Number(starred.has(b.view.id)) - Number(starred.has(a.view.id));
    const order = sort === 'starred' ? (a, b) => starredFirst(a, b) || byName(a, b) : sorters[sort];
    const results = matched.filter((m) => passes(m)).sort(order);
    const starredCount = results.filter(({ view }) => starred.has(view.id)).length;
    const data = results.slice(offset, offset + limit).map(({ entry, view }) => ({
      ...view,
      starred: starred.has(view.id),
      ...(searching && { reasons: ranking.reasons.get(view.id) || [] }),
      ...(canSeeContact && entry.contact),
      ...(canEdit && entry.editorOnly),
    }));

    res.status(200).json({
      error: false,
      count: results.length,
      starredCount,
      ...(searching && { mode: ranking.mode }),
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

module.exports = { listAlumni, countListedAlumni, alumCard };
