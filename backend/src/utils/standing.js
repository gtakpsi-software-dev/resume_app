const STANDINGS = ['Freshman', 'Sophomore', 'Junior', 'Senior'];
const PROBLEM = 'Standing should be Freshman, Sophomore, Junior or Senior.';

const WORDS = [
  ['Freshman', /^(freshman|freshmen|fresh|fr|frosh|1|1st|first)(\s*years?)?$/i],
  ['Sophomore', /^(sophomore|sophomores|sophmore|sophmores|soph|so|2|2nd|second)(\s*years?)?$/i],
  ['Junior', /^(junior|juniors|jr|3|3rd|third)(\s*years?)?$/i],
  ['Senior', /^(senior|seniors|sr|4|4th|fourth)(\s*years?)?$/i],
];

const parseStanding = (text) => {
  const value = String(text || '').replace(/[.'’]/g, '').replace(/\s+/g, ' ').trim();
  if (!value) return null;
  return WORDS.find(([, rule]) => rule.test(value))?.[0] || undefined;
};

const cleanStanding = (value) => {
  if (value === null || value === '') return { value: null };
  if (typeof value !== 'string') return { problem: PROBLEM };
  const parsed = parseStanding(value);
  return parsed ? { value: parsed } : { problem: PROBLEM };
};

const SPRING_ENDS_MONTH = 7;

const isSpring = (now = new Date()) => now.getMonth() < SPRING_ENDS_MONTH;

const BUMPS = STANDINGS.slice(0, -1).map((from, i) => [from, STANDINGS[i + 1]]).reverse();

module.exports = { STANDINGS, parseStanding, cleanStanding, isSpring, BUMPS };
