const TERMS = ['Spring', 'Fall'];
const EARLIEST_YEAR = 1950;
const YEARS_AHEAD = 2;
const FALL_STARTS_MONTH = 7;

const TERM_WORDS = [
  ['Fall', /^(f|fa|fal|fall)$/i],
  ['Spring', /^(s|sp|spr|spring)$/i],
];

const fullYear = (digits) => (digits.length === 2 ? 2000 + Number(digits) : Number(digits));

const inRange = (year) => Number.isInteger(year) && year >= EARLIEST_YEAR && year <= new Date().getFullYear() + YEARS_AHEAD;

const termFrom = (word) => TERM_WORDS.find(([, rule]) => rule.test(word))?.[0] || null;

const splitTermYear = (value) => {
  const wordFirst = value.match(/^([a-z]+)\s*(\d{2}|\d{4})$/i);
  if (wordFirst) return [wordFirst[1], wordFirst[2]];
  const yearFirst = value.match(/^(\d{4})\s*([a-z]+)$/i);
  return yearFirst ? [yearFirst[2], yearFirst[1]] : null;
};

const parsePledgeClass = (text) => {
  const value = String(text || '').replace(/[.'’]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!value) return null;
  const parts = splitTermYear(value);
  if (!parts) return undefined;
  const term = termFrom(parts[0]);
  const year = fullYear(parts[1]);
  return term && inRange(year) ? { term, year } : undefined;
};

const cleanPledgeClass = (value) => {
  if (value === null || value === '') return { value: null };
  if (typeof value === 'string') {
    const parsed = parsePledgeClass(value);
    return parsed ? { value: parsed } : { problem: "Pledge class should look like Fall 2025." };
  }
  if (typeof value !== 'object' || Array.isArray(value)) return { problem: "Pledge class should look like Fall 2025." };
  const year = Number(value.year);
  if (!TERMS.includes(value.term) || !inRange(year)) return { problem: "Pledge class should look like Fall 2025." };
  return { value: { term: value.term, year } };
};

const currentPledgeClass = (now = new Date()) => ({
  term: now.getMonth() >= FALL_STARTS_MONTH ? 'Fall' : 'Spring',
  year: now.getFullYear(),
});

const pledgeClassLabel = (pc) => (pc?.term && pc?.year ? `${pc.term} '${String(pc.year).slice(-2)}` : null);

const pledgeClassOrder = (pc) => (pc?.year ? pc.year * 2 + TERMS.indexOf(pc.term) : 0);

const samePledgeClass = (a, b) => (a?.term || null) === (b?.term || null) && (a?.year || null) === (b?.year || null);

module.exports = { TERMS, currentPledgeClass, parsePledgeClass, cleanPledgeClass, pledgeClassLabel, pledgeClassOrder, samePledgeClass };
