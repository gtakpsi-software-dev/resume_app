const { splitPersonName } = require('./personName');
const {
  normalizeEmail,
  normalizePhone,
  linkedinUrl,
  normalizeRegion,
  text,
  INDUSTRIES,
  TERMS: IMPORTED_TERMS,
} = require('./alumniNormalize');

const TERMS = ['Spring', 'Fall'];
const LEGACY_TERMS = IMPORTED_TERMS.filter((term) => !TERMS.includes(term));

const STATUSES = ['active', 'retired', 'deceased'];
const EDITABLE = [
  'firstName', 'lastName', 'altName', 'status', 'industry', 'company', 'position', 'email', 'phone', 'linkedin',
  'graduation', 'major', 'pledgeClass', 'chapterRoles', 'city', 'region',
];

const LIMITS = { name: 100, short: 60, text: 300, url: 500, long: 2000 };

const reader = (body, problems) => (key, label, max) => {
  const value = text(typeof body[key] === 'string' ? body[key] : '');
  if (value.length > max) problems.push(`${label} is too long (${max} characters max).`);
  return value.slice(0, max) || null;
};

const keptTerm = (term, current, label, problems) => {
  if (!term) return null;
  if (TERMS.includes(term)) return term;
  if (LEGACY_TERMS.includes(term) && current?.term === term) return term;
  problems.push(`${label} must be a Spring or Fall semester.`);
  return null;
};

const termYear = (value, label, problems, current) => {
  const year = Number(value?.year);
  if (!value?.year) {
    if (value?.term) problems.push(`${label} needs a year.`);
    return null;
  }
  if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 6) {
    problems.push(`${label} year must be a real year.`);
    return null;
  }
  return { year, term: keptTerm(value.term, current, label, problems) };
};

const checked = (normalize, message) => (read, key, label, max, problems) => {
  const raw = read(key, label, max);
  const value = raw && normalize(raw);
  if (raw && !value) problems.push(message);
  return value || null;
};

const plain = (read, key, label, max) => read(key, label, max);

const CLEANERS = {
  firstName: [plain, 'First name', LIMITS.name],
  lastName: [plain, 'Last name', LIMITS.name],
  altName: [plain, 'Also goes by', LIMITS.short],
  company: [plain, 'Company', LIMITS.text],
  position: [plain, 'Position', LIMITS.text],
  major: [plain, 'Major', LIMITS.text],
  chapterRoles: [plain, 'Chapter history', LIMITS.long],
  city: [plain, 'City', LIMITS.text],
  region: [(read, ...args) => normalizeRegion(read(...args)), 'State', LIMITS.short],
  email: [checked(normalizeEmail, "Email doesn't look right."), 'Email', LIMITS.text],
  phone: [checked(normalizePhone, 'Phone must be a 10-digit US number.'), 'Phone', LIMITS.short],
  linkedin: [checked(linkedinUrl, 'LinkedIn must be a linkedin.com/in/ link.'), 'LinkedIn', LIMITS.url],
};

const cleanField = (key, body, read, problems, current) => {
  if (key === 'status') {
    if (body.status !== undefined && body.status !== null && !STATUSES.includes(body.status)) problems.push('Unknown status.');
    return STATUSES.includes(body.status) ? body.status : 'active';
  }
  if (key === 'industry') return INDUSTRIES.includes(body.industry) ? body.industry : null;
  if (key === 'graduation') return termYear(body.graduation, 'Graduation', problems, current?.graduation);
  if (key === 'pledgeClass') return termYear(body.pledgeClass, 'Pledge class', problems, current?.pledgeClass);
  const [clean, label, max] = CLEANERS[key];
  return clean(read, key, label, max, problems);
};

const cleanFields = (body = {}, keys = EDITABLE, current = null) => {
  const problems = [];
  const read = reader(body, problems);
  const values = Object.fromEntries(
    keys.filter((key) => EDITABLE.includes(key)).map((key) => [key, cleanField(key, body, read, problems, current)])
  );
  if ('firstName' in values && 'lastName' in values) {
    const split = splitPersonName(values.firstName, values.lastName);
    values.firstName = split.firstName || null;
    values.lastName = split.lastName || null;
    if ('altName' in values && !values.altName && split.altName) values.altName = split.altName.slice(0, LIMITS.short);
  }
  const names = ['firstName', 'lastName'].filter((key) => key in values);
  if (names.some((key) => !values[key])) problems.push('First and last name are required.');
  return { values, problems };
};

const cleanAlumInput = (body = {}, current = null) => cleanFields(body, EDITABLE, current);

const loose = (value) => {
  if (value && typeof value === 'object') return value.year || value.term ? `${Number(value.year) || ''}|${value.term || ''}` : '';
  return String(value ?? '').trim();
};

const changedKeys = (current, body) => EDITABLE.filter((key) => key in body && loose(current[key]) !== loose(body[key]));

const comparable = (value) =>
  value && typeof value === 'object' ? { year: value.year ?? null, term: value.term ?? null } : value ?? null;

const same = (a, b) => JSON.stringify(comparable(a)) === JSON.stringify(comparable(b));

const diff = (before, after) =>
  EDITABLE.filter((key) => key in after && !same(before[key], after[key])).map((key) => ({
    field: key,
    from: before[key] ?? null,
    to: after[key] ?? null,
  }));

const termLabel = (value) => (value?.year ? [value.term, value.year].filter(Boolean).join(' ') : '');

const CSV_COLUMNS = [
  ['First Name', (a) => (a.altName ? `${a.firstName} (${a.altName})` : a.firstName)],
  ['Last Name', (a) => a.lastName],
  ['Industry', (a) => (a.status === 'retired' ? 'Retired' : a.industryRaw || a.industry)],
  ['Company/School Name', (a) => a.company],
  ['Current Position', (a) => a.position],
  ['Email Address', (a) => a.email],
  ['Phone Helper Column', () => ''],
  ['Phone #', (a) => a.phone],
  ['LinkedIn Helper Column', () => ''],
  ['LinkedIn', (a) => a.linkedin],
  ['Graduating Class', (a) => termLabel(a.graduation)],
  ['Major', (a) => a.major],
  ['AKPsi Pledge Class', (a) => termLabel(a.pledgeClass)],
  ['AKPsi History', (a) => a.chapterRoles],
  ['City', (a) => a.city],
  ['State', (a) => a.region],
  ['Status', (a) => (a.status === 'deceased' ? 'Deceased' : '')],
];

const csvCell = (value) => {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const toCsv = (alumni) =>
  [CSV_COLUMNS.map(([header]) => header), ...alumni.map((a) => CSV_COLUMNS.map(([, pick]) => pick(a)))]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n');

const PUBLIC_FIELDS = EDITABLE.filter((key) => key !== 'status' && key !== 'altName');

module.exports = { cleanAlumInput, cleanFields, changedKeys, diff, toCsv, EDITABLE, PUBLIC_FIELDS, INDUSTRIES, TERMS };
