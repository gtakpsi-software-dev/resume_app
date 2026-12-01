const crypto = require('crypto');
const { parsePledgeClass, cleanPledgeClass, pledgeClassLabel } = require('./pledgeClass');
const { cleanGraduation, graduationLabel } = require('./graduation');
const { parseStanding } = require('./standing');

const STATUSES = ['Active', 'Experienced', 'TI', 'GSP', 'BR', 'BIP', 'AB', 'LoA', 'GAP'];
const TIERS = ['Blue', 'Gold'];
const HOUSES = ['Bears', 'Joeys', 'Leopards', 'Lizards'];

const TEXT_MAX = 120;
const LIST_MAX = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+\d\s().-]{7,25}$/;
const BLANK = /^(n\/?a|none|null|nil|-+|—|tbd)$/i;
const SCIENTIFIC = /^\d+(\.\d+)?e\+?\d+$/i;
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const DAY_MS = 24 * 60 * 60 * 1000;
const EARLIEST_BIRTH_YEAR = 1950;

const text = (value) => {
  const cleaned = String(value ?? '').replace(/\s*\[Excel[^\]]*\]\s*$/i, '').replace(/\s+/g, ' ').trim();
  return BLANK.test(cleaned) ? '' : cleaned;
};

const unscientific = (value) => {
  const cleaned = text(value);
  if (!SCIENTIFIC.test(cleaned)) return cleaned;
  const number = Number(cleaned);
  return Number.isSafeInteger(number) ? String(number) : cleaned;
};

const STATUS_WORDS = [
  ['Active', /^active$/i],
  ['Experienced', /^experienced$/i],
  ['TI', /^(ti|temporary inactive|temporarily inactive)$/i],
  ['GSP', /^(gsp|graduating senior( program)?)$/i],
  ['BR', /^(br|brother recognition)$/i],
  ['BIP', /^(bip|brother interim( program)?)( - (financial|time))?$/i],
  ['AB', /^(ab|affiliate( brother)?)$/i],
  ['LoA', /^(loa|leave of absence)$/i],
  ['GAP', /^(gap|graduate affiliate( program)?)$/i],
];

const parseTier = (word) => TIERS.find((tier) => tier.toLowerCase() === String(word || '').trim().toLowerCase());

const parseStatus = (value) => {
  const raw = text(value);
  if (!raw) return null;
  const match = raw.match(/^(.*?)\s*\(\s*([a-z]+)\s*\)\s*$/i);
  const [word, tierWord] = match ? [match[1], match[2]] : [raw, ''];
  const status = STATUS_WORDS.find(([, rule]) => rule.test(word.trim()))?.[0];
  if (!status) return undefined;
  const tier = parseTier(tierWord);
  if (tierWord && !tier) return undefined;
  return { status, tier: tier || null };
};

const HOUSE_ALIASES = Object.fromEntries(HOUSES.flatMap((house) => [[house.toLowerCase(), house], [house.slice(0, -1).toLowerCase(), house]]));

const cleanHouse = (value) => {
  const raw = text(value);
  if (!raw) return { value: null };
  if (raw.length > 40) return { problem: 'House is too long.' };
  const known = HOUSE_ALIASES[raw.toLowerCase()];
  return known ? { value: known } : { value: raw, unusual: true };
};

const cleanText = (label, max = TEXT_MAX) => (value) => {
  const raw = text(value);
  if (!raw) return { value: null };
  return raw.length > max ? { problem: `${label} must be ${max} characters or fewer.` } : { value: raw };
};

const cleanList = (value) => {
  const items = (Array.isArray(value) ? value : String(value ?? '').split(','))
    .map((item) => text(item))
    .filter(Boolean);
  const unique = [...new Map(items.map((item) => [item.toLowerCase(), item])).values()];
  if (unique.length > LIST_MAX) return { problem: `List up to ${LIST_MAX} directorships.` };
  if (unique.some((item) => item.length > 60)) return { problem: 'Each directorship must be 60 characters or fewer.' };
  return { value: unique.length ? unique : null };
};

const cleanPhone = (value) => {
  const raw = unscientific(value);
  if (!raw) return { value: null };
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  if (digits.length === 10) return { value: `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` };
  return PHONE.test(raw) ? { value: raw } : { problem: "Phone number doesn't look right." };
};

const cleanZelle = (value) => {
  const raw = unscientific(value);
  if (!raw) return { value: null };
  if (/^[\d\s().+-]+$/.test(raw)) return cleanPhone(raw);
  return raw.length > TEXT_MAX ? { problem: 'Zelle must be 120 characters or fewer.' } : { value: raw };
};

const cleanEmail = (label) => (value) => {
  const raw = text(value).toLowerCase();
  if (!raw) return { value: null };
  return EMAIL.test(raw) && raw.length <= TEXT_MAX ? { value: raw } : { problem: `${label} doesn't look like an email.` };
};

const cleanLinkedin = (value) => {
  const raw = text(value);
  if (!raw) return { value: null };
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = url.hostname.toLowerCase();
    const isLinkedin = host === 'linkedin.com' || host.endsWith('.linkedin.com');
    if (isLinkedin && /^\/(in|pub)\/[^/]+/.test(url.pathname)) {
      return { value: `https://www.linkedin.com${url.pathname.replace(/\/+$/, '')}` };
    }
  } catch {
    return { problem: 'LinkedIn must be a linkedin.com/in/ profile link.' };
  }
  return { problem: 'LinkedIn must be a linkedin.com/in/ profile link.' };
};

const validDate = (year, month, day) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  const fits = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return fits && year >= EARLIEST_BIRTH_YEAR && date <= new Date() ? date : null;
};

const parseDate = (value) => {
  const raw = unscientific(value);
  if (!raw) return null;
  if (/^\d{4,5}(\.0+)?$/.test(raw)) {
    const date = new Date(EXCEL_EPOCH + Math.round(Number(raw)) * DAY_MS);
    return validDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()) || undefined;
  }
  const us = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (us) return validDate(Number(us[3]), Number(us[1]), Number(us[2])) || undefined;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3])) || undefined;
  return undefined;
};

const cleanDate = (value) => {
  if (value instanceof Date) return { value };
  const date = parseDate(value);
  if (date === undefined) return { problem: 'Birthday should look like 6/14/2005.' };
  return { value: date };
};

const normalizeGtid = (value) => {
  const raw = unscientific(value).replace(/\s|-/g, '');
  if (!raw) return null;
  return /^\d{9}$/.test(raw) ? raw : undefined;
};

const gtidKey = () => process.env.GTID_HASH_KEY || '';

const hashGtid = (gtid) => crypto.createHmac('sha256', gtidKey()).update(gtid).digest('hex');

const cleanGtid = (value) => {
  const gtid = normalizeGtid(value);
  if (gtid === null) return { value: null };
  if (gtid === undefined) return { problem: 'GTID should be 9 digits.' };
  if (!gtidKey()) return { problem: "GTIDs can't be saved until GTID_HASH_KEY is set on the server." };
  return { value: hashGtid(gtid) };
};

const cleanStatus = (value) => {
  const parsed = parseStatus(value);
  if (parsed === null) return { value: null };
  if (parsed === undefined || parsed.tier) return { problem: `Status should be one of ${STATUSES.join(', ')}.` };
  return { value: parsed.status };
};

const cleanTier = (value) => {
  const raw = text(value);
  if (!raw || /^(no|none|no tier)$/i.test(raw)) return { value: null };
  const tier = parseTier(raw);
  return tier ? { value: tier } : { problem: 'Tier should be Blue, Gold or none.' };
};

const cleanName = (label) => (value) => {
  const raw = text(value);
  if (!raw) return { problem: `${label} can't be blank.` };
  return raw.length > 80 ? { problem: `${label} must be 80 characters or fewer.` } : { value: raw };
};

const cleanPc = (value) => {
  if (Array.isArray(value)) return { problem: 'Pledge class should look like Fall 2025.' };
  if (value && typeof value === 'object') return cleanPledgeClass(value);
  const raw = text(value);
  if (!raw) return { value: null };
  const parsed = parsePledgeClass(raw);
  return parsed ? { value: parsed } : { problem: 'Pledge class should look like Fall 2025.' };
};

const cleanGrad = (value) => {
  if (Array.isArray(value)) return { problem: 'Graduation should look like Spring 2028.' };
  if (value && typeof value === 'object') return cleanGraduation(value);
  const raw = text(value);
  return raw ? cleanGraduation(raw) : { value: null };
};

const cleanStandingValue = (value) => {
  const raw = text(value);
  if (!raw) return { value: null };
  const parsed = parseStanding(raw);
  return parsed ? { value: parsed } : { problem: 'Year should be Freshman, Sophomore, Junior or Senior.' };
};

const isoDate = (date) => (date instanceof Date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : null);

const termText = (value) => (value?.term && value?.year ? `${value.term} ${value.year}` : null);

const displayValue = (kind, value) => {
  if (value === null || value === undefined || value === '') return '';
  if (kind === 'date') return isoDate(value instanceof Date ? value : new Date(value)) || '';
  if (kind === 'term') return termText(value) || '';
  if (kind === 'list') return (value || []).join(', ');
  return String(value);
};

module.exports = {
  STATUSES,
  TIERS,
  HOUSES,
  text,
  unscientific,
  parseStatus,
  parseDate,
  normalizeGtid,
  hashGtid,
  gtidKey,
  cleanHouse,
  cleanText,
  cleanList,
  cleanPhone,
  cleanZelle,
  cleanEmail,
  cleanLinkedin,
  cleanDate,
  cleanGtid,
  cleanStatus,
  cleanTier,
  cleanName,
  cleanPc,
  cleanGrad,
  cleanStandingValue,
  isoDate,
  termText,
  displayValue,
  pledgeClassLabel,
  graduationLabel,
};
