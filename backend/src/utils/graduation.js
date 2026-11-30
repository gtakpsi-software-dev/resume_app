const GRAD_TERMS = ['Spring', 'Fall'];
const TERM_ENDS = { Spring: [4, 31], Fall: [11, 31] };
const YEARS_BACK = 1;
const YEARS_AHEAD = 6;
const problem = () => `Undergrad graduation should be a Spring or Fall semester between ${new Date().getFullYear() - YEARS_BACK} and ${new Date().getFullYear() + YEARS_AHEAD}.`;

const TERM_WORDS = [
  ['Spring', /^(s|sp|spr|spring)$/i],
  ['Fall', /^(f|fa|fal|fall)$/i],
];

const inRange = (year, now = new Date()) =>
  Number.isInteger(year) && year >= now.getFullYear() - YEARS_BACK && year <= now.getFullYear() + YEARS_AHEAD;

const fromText = (text) => {
  const value = String(text).replace(/[.'’,]/g, ' ').replace(/\s+/g, ' ').trim();
  const match = value.match(/^([a-z]+)\s*(\d{2}|\d{4})$/i) || value.match(/^(\d{4})\s*([a-z]+)$/i);
  if (!match) return null;
  const [word, digits] = /^\d/.test(match[1]) ? [match[2], match[1]] : [match[1], match[2]];
  const term = TERM_WORDS.find(([, rule]) => rule.test(word))?.[0];
  const year = digits.length === 2 ? 2000 + Number(digits) : Number(digits);
  return term && inRange(year) ? { term, year } : null;
};

const cleanGraduation = (value) => {
  if (value === null || value === '') return { value: null };
  if (typeof value === 'string') {
    const parsed = fromText(value);
    return parsed ? { value: parsed } : { problem: problem() };
  }
  if (typeof value !== 'object' || Array.isArray(value)) return { problem: problem() };
  const year = Number(value.year);
  return GRAD_TERMS.includes(value.term) && inRange(year) ? { value: { term: value.term, year } } : { problem: problem() };
};

const termEnd = ({ term, year }) => {
  const [month, day] = TERM_ENDS[term];
  return new Date(year, month, day, 23, 59, 59);
};

const FALL_STARTS = 7;

const semesterEnd = (now = new Date()) =>
  termEnd({ term: now.getMonth() < FALL_STARTS ? 'Spring' : 'Fall', year: now.getFullYear() });

const graduatesBy = (graduation, now = new Date()) =>
  Boolean(graduation?.term && graduation?.year) && termEnd(graduation) <= semesterEnd(now);

const graduationLabel = (g) => (g?.term && g?.year ? `${g.term} '${String(g.year).slice(-2)}` : null);

const graduationOrder = (g) => (g?.year ? g.year * GRAD_TERMS.length + GRAD_TERMS.indexOf(g.term) : 0);

const presentGraduation = (g) => (g?.term && g?.year ? { term: g.term, year: g.year } : null);

module.exports = { GRAD_TERMS, YEARS_BACK, YEARS_AHEAD, cleanGraduation, termEnd, semesterEnd, graduatesBy, graduationLabel, graduationOrder, presentGraduation };
