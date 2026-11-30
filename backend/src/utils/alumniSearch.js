const { cosineSimilarity } = require('./resumeSearch');
const { US_STATES } = require('./alumniNormalize');

const FILLER = new Set([
  'a', 'an', 'and', 'the', 'of', 'in', 'for', 'with', 'at', 'to', 'on', 'or', 'from', 'into', 'by',
  'people', 'person', 'alumni', 'alum', 'alums', 'alumnus', 'alumna', 'brother', 'brothers',
  'who', 'whos', 'that', 'is', 'are', 'was', 'were', 'any', 'all', 'some', 'someone', 'anyone', 'anybody', 'somebody',
  'work', 'works', 'working', 'worked', 'currently', 'now', 'based', 'live', 'lives', 'living', 'located',
  'find', 'show', 'me', 'looking', 'need', 'want', 'akpsi', 'akp',
]);

const WEIGHTS = { name: 5, company: 4, position: 3, industry: 3, major: 2, chapterRoles: 2, city: 2, region: 1, classLabel: 1 };
const SUFFIXES = ['ants', 'ant', 'ings', 'ing', 'ers', 'er', 'ists', 'ist', 'ions', 'ion', 'ics', 's'];
const MIN_STEM = 4;
const MAX_ALIAS_WORDS = 3;
const VECTOR_HITS = 30;
const VECTOR_SCORE_GAP = 0.05;
const RRF_K = 60;
const KEYWORD_WEIGHT = 1;
const VECTOR_WEIGHT = 0.5;
const CHAPTER_REASON_MAX = 60;

const fold = (value) => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const toWords = (value) => fold(value).replace(/[.'’]/g, '').split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);

const only = (field, value) => ({ field, words: toWords(value) });
const any = (value) => ({ field: null, words: toWords(value) });

const BAY_AREA = ['san francisco', 'oakland', 'san jose', 'palo alto', 'mountain view', 'menlo park', 'sunnyvale', 'cupertino', 'redwood city', 'santa clara'];
const IB_FIRMS = ['goldman', 'morgan stanley', 'jp morgan', 'jpmorgan', 'evercore', 'lazard', 'moelis', 'centerview', 'jefferies', 'houlihan'];

const ALIAS_LIST = [
  [['nyc', 'new york city', 'manhattan'], ['new york', 'brooklyn', 'manhattan']],
  [['sf', 'san fran'], ['san francisco']],
  [['bay area', 'silicon valley'], BAY_AREA],
  [['atl'], ['atlanta']],
  [['la'], ['los angeles', only('region', 'LA')]],
  [['dc'], ['washington', only('region', 'DC')]],
  [['philly'], ['philadelphia']],
  [['ib', 'investment banking', 'investment banker', 'investment bank'], ['investment bank', 'banker', ...IB_FIRMS]],
  [['pe', 'private equity'], ['private equity', 'buyout']],
  [['vc', 'venture capital'], ['venture', 'vc']],
  [['quant', 'quants'], ['quant', 'trader', 'trading', 'citadel', 'jane street', 'two sigma', 'de shaw', 'hudson river']],
  [['swe', 'sde', 'software engineer', 'software developer', 'developer', 'programmer'], ['software', 'developer', 'swe', only('industry', 'Software Engineering')]],
  [['pm', 'product manager', 'product management', 'apm'], ['product manager', 'product management', 'program manager', only('industry', 'Product')]],
  [['mbb'], ['mckinsey', 'boston consulting', 'bcg', 'bain']],
  [['big 4', 'big four'], ['deloitte', 'pwc', 'pricewaterhousecoopers', 'ey', 'ernst young', 'kpmg']],
  [['lawyer', 'lawyers', 'attorney', 'attorneys'], ['attorney', 'counsel', 'lawyer', 'legal', only('industry', 'Law')]],
  [['founder', 'founders', 'startup', 'startups'], ['founder', 'startup', only('industry', 'Entrepreneurship')]],
  ...Object.entries(US_STATES).map(([state, code]) => [[state], [state, only('region', code)]]),
];

const ALIASES = new Map(
  ALIAS_LIST.flatMap(([keys, alts]) => {
    const parsed = alts.map((alt) => (typeof alt === 'string' ? any(alt) : alt));
    return keys.map((key) => [toWords(key).join(' '), parsed]);
  })
);

const stem = (token) => {
  const suffix = SUFFIXES.find((s) => token.endsWith(s) && token.length - s.length >= MIN_STEM);
  return suffix ? token.slice(0, -suffix.length) : token;
};

const wordMatches = (token, word) => {
  if (token.length <= 2) return word === token;
  return word.startsWith(token) || word.startsWith(stem(token));
};

const acronym = (words) => (words.length > 1 ? words.filter((w) => !FILLER.has(w)).map((w) => w[0]).join('') : '');

const phraseIn = (phrase, words, allowAcronym) => {
  if (phrase.length === 1) return words.some((w) => wordMatches(phrase[0], w)) || (allowAcronym && acronym(words) === phrase[0]);
  const last = phrase.length - 1;
  for (let i = 0; i + last < words.length; i += 1) {
    if (phrase.every((p, j) => (j === last ? wordMatches(p, words[i + j]) : p === words[i + j]))) return true;
  }
  return false;
};

const altMatches = (alt, field) =>
  alt.field
    ? alt.field === field.field && alt.words.join(' ') === field.words.join(' ')
    : phraseIn(alt.words, field.words, field.field !== 'name');

const parseQuery = (q) => {
  const words = toWords(q).slice(0, 20);
  const terms = [];
  let i = 0;
  while (i < words.length) {
    const size = [MAX_ALIAS_WORDS, 2, 1].find((n) => i + n <= words.length && ALIASES.has(words.slice(i, i + n).join(' ')));
    if (size) {
      terms.push({ label: words.slice(i, i + size).join(' '), alts: ALIASES.get(words.slice(i, i + size).join(' ')) });
      i += size;
    } else {
      if (!FILLER.has(words[i])) terms.push({ label: words[i], alts: [{ field: null, words: [words[i]] }] });
      i += 1;
    }
  }
  return terms;
};

const searchFields = (entry) =>
  Object.entries(entry)
    .filter(([field, value]) => WEIGHTS[field] && value)
    .map(([field, value]) => ({ field, value, weight: WEIGHTS[field], words: toWords(value) }));

const matchEntry = (fields, terms) => {
  let matched = 0;
  let score = 0;
  let nameOnly = true;
  const hits = new Map();
  for (const term of terms) {
    const found = fields.filter((f) => term.alts.some((alt) => altMatches(alt, f)));
    if (!found.length) continue;
    matched += 1;
    score += Math.max(...found.map((f) => f.weight));
    if (!found.some((f) => f.field === 'name')) nameOnly = false;
    found.forEach((f) => hits.set(f.field, f));
  }
  return { matched, score, nameOnly, hits: [...hits.values()] };
};

const REASONS = {
  company: (f) => `Works at ${f.value}`,
  position: (f) => f.value,
  industry: (f) => `Industry: ${f.value}`,
  major: (f) => `Major: ${f.value}`,
  chapterRoles: (f) => `Chapter: ${f.value.length > CHAPTER_REASON_MAX ? `${f.value.slice(0, CHAPTER_REASON_MAX - 1)}…` : f.value}`,
  city: (_, view) => `Based in ${view.location}`,
  region: (_, view) => `Based in ${view.location}`,
  classLabel: (f) => f.value,
};

const reasonsFor = (hits, view) =>
  [...new Set(hits.filter((f) => REASONS[f.field]).sort((a, b) => b.weight - a.weight).map((f) => REASONS[f.field](f, view)))].slice(0, 2);

const keywordRanking = (entries, terms) => {
  const hits = entries
    .map((entry) => ({ entry, ...matchEntry(entry.fields, terms) }))
    .filter((h) => h.matched > 0);
  const complete = hits.filter((h) => h.matched === terms.length);
  const pool = complete.length ? complete : hits;
  return {
    ranked: pool.sort((a, b) => b.matched - a.matched || b.score - a.score),
    nameLookup: complete.length > 0 && complete.every((h) => h.nameOnly),
  };
};

const vectorRanking = (entries, queryVector) => {
  const scored = entries
    .filter((e) => e.embedding)
    .map((e) => ({ entry: e, score: cosineSimilarity(queryVector, e.embedding) }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score);
  const best = scored[0]?.score ?? 0;
  return scored.filter((h) => h.score >= best - VECTOR_SCORE_GAP).slice(0, VECTOR_HITS).map((h) => h.entry);
};

const fuse = (rankings) => {
  const scores = new Map();
  rankings.forEach(([weight, ids]) =>
    ids.forEach((id, index) => scores.set(id, (scores.get(id) || 0) + weight / (RRF_K + index + 1)))
  );
  return scores;
};

const rankAlumni = (entries, terms, queryVector) => {
  const { ranked, nameLookup } = keywordRanking(entries, terms);
  const similar = queryVector && !nameLookup ? vectorRanking(entries, queryVector) : [];
  const scores = fuse([
    [KEYWORD_WEIGHT, ranked.map((h) => h.entry.view.id)],
    [VECTOR_WEIGHT, similar.map((e) => e.view.id)],
  ]);
  const reasons = new Map(ranked.map((h) => [h.entry.view.id, reasonsFor(h.hits, h.entry.view)]));
  similar.forEach((e) => !reasons.has(e.view.id) && reasons.set(e.view.id, ['Similar background']));
  return { scores, reasons, mode: queryVector ? 'hybrid' : 'keyword' };
};

const classLabel = (a) => {
  if (a.graduation?.year) return `Class of ${a.graduation.year}`;
  if (a.pledgeClass?.year) return `Pledged ${[a.pledgeClass.term, a.pledgeClass.year].filter(Boolean).join(' ')}`;
  return '';
};

module.exports = { parseQuery, searchFields, rankAlumni, classLabel };
