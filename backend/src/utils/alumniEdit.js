const {
  normalizeEmail,
  normalizePhone,
  linkedinUrl,
  normalizeRegion,
  text,
  INDUSTRIES,
  TERMS,
} = require('./alumniNormalize');

const STATUSES = ['active', 'retired', 'deceased'];
const EDITABLE = [
  'firstName', 'lastName', 'status', 'industry', 'company', 'position', 'email', 'phone', 'linkedin',
  'graduation', 'major', 'pledgeClass', 'chapterRoles', 'city', 'region',
];

const field = (value, max = 120) => text(typeof value === 'string' ? value : '').slice(0, max) || null;

const termYear = (value, label, problems) => {
  const year = Number(value?.year);
  if (!value?.year) return null;
  if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 6) {
    problems.push(`${label} year must be a real year.`);
    return null;
  }
  return { year, term: TERMS.includes(value.term) ? value.term : null };
};

const cleanAlumInput = (body = {}) => {
  const problems = [];
  const values = {
    firstName: field(body.firstName, 80),
    lastName: field(body.lastName, 80),
    status: STATUSES.includes(body.status) ? body.status : 'active',
    industry: INDUSTRIES.includes(body.industry) ? body.industry : null,
    company: field(body.company),
    position: field(body.position),
    email: null,
    phone: null,
    linkedin: null,
    graduation: termYear(body.graduation, 'Graduation', problems),
    major: field(body.major),
    pledgeClass: termYear(body.pledgeClass, 'Pledge class', problems),
    chapterRoles: field(body.chapterRoles, 500),
    city: field(body.city),
    region: normalizeRegion(field(body.region, 60)),
  };

  if (!values.firstName || !values.lastName) problems.push('First and last name are required.');

  const email = field(body.email, 254);
  values.email = email && normalizeEmail(email);
  if (email && !values.email) problems.push("Email doesn't look right.");

  const phone = field(body.phone, 30);
  values.phone = phone && normalizePhone(phone);
  if (phone && !values.phone) problems.push('Phone must be a 10-digit US number.');

  const linkedin = field(body.linkedin, 300);
  values.linkedin = linkedin && linkedinUrl(linkedin);
  if (linkedin && !values.linkedin) problems.push('LinkedIn must be a linkedin.com/in/ link.');

  return { values, problems };
};

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

const diff = (before, after) =>
  EDITABLE.filter((key) => !same(before[key], after[key])).map((key) => ({
    field: key,
    from: before[key] ?? null,
    to: after[key] ?? null,
  }));

const termLabel = (value) => (value?.year ? [value.term, value.year].filter(Boolean).join(' ') : '');

const CSV_COLUMNS = [
  ['First Name', (a) => a.firstName],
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

module.exports = { cleanAlumInput, diff, toCsv, EDITABLE, INDUSTRIES };
