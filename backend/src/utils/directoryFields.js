const values = require('./directoryValues');

const LEVELS = { all: 1, brother: 2, private: 3 };

const field = (key, label, path, kind, visibility, clean, options = {}) => ({
  key,
  label,
  path,
  kind,
  visibility,
  clean,
  correctable: options.correctable !== false,
  fromSheet: options.fromSheet !== false,
  clearOnBlank: options.clearOnBlank ?? path.startsWith('directory.'),
});

const FIELDS = [
  field('firstName', 'First name', 'firstName', 'text', 'all', values.cleanName('First name')),
  field('lastName', 'Last name', 'lastName', 'text', 'all', values.cleanName('Last name')),
  field('altName', 'Also goes by', 'altName', 'text', 'all', values.cleanText('Also goes by', 80), { clearOnBlank: false }),
  field('status', 'Status', 'directory.status', 'text', 'brother', values.cleanStatus),
  field('tier', 'Dues tier', 'directory.tier', 'text', 'private', values.cleanTier),
  field('directorships', 'Directorships', 'directory.directorships', 'list', 'all', values.cleanList),
  field('major', 'Major', 'directory.major', 'text', 'all', values.cleanText('Major')),
  field('pledgeClass', 'Pledge class', 'pledgeClass', 'term', 'all', values.cleanPc),
  field('standing', 'Year', 'standing', 'text', 'all', values.cleanStandingValue),
  field('graduation', 'Graduation', 'graduation', 'term', 'all', values.cleanGrad, { correctable: false }),
  field('house', 'House', 'directory.house', 'text', 'brother', values.cleanHouse),
  field('family', 'Family', 'directory.family', 'text', 'all', values.cleanText('Family', 60)),
  field('phone', 'Phone', 'directory.phone', 'text', 'all', values.cleanPhone),
  field('linkedin', 'LinkedIn', 'directory.linkedin', 'text', 'all', values.cleanLinkedin),
  field('hometown', 'Hometown', 'directory.hometown', 'text', 'all', values.cleanText('Hometown')),
  field('gtEmail', 'GT email', 'directory.gtEmail', 'text', 'private', values.cleanEmail('GT email')),
  field('gtUsername', 'GT username', 'directory.gtUsername', 'text', 'private', values.cleanText('GT username', 40)),
  field('dietary', 'Dietary restrictions', 'directory.dietary', 'text', 'private', values.cleanText('Dietary restrictions', 300)),
  field('gender', 'Gender', 'directory.gender', 'text', 'private', values.cleanText('Gender', 40)),
  field('birthday', 'Birthday', 'directory.birthday', 'date', 'private', values.cleanDate),
  field('venmo', 'Venmo', 'directory.venmo', 'text', 'private', values.cleanText('Venmo', 60)),
  field('zelle', 'Zelle', 'directory.zelle', 'text', 'private', values.cleanZelle),
  field('gtid', 'GTID', 'directory.gtidHash', 'secret', 'private', values.cleanGtid, { correctable: false, clearOnBlank: false }),
];

const BY_KEY = new Map(FIELDS.map((f) => [f.key, f]));

const getPath = (doc, path) => path.split('.').reduce((value, part) => (value == null ? undefined : value[part]), doc);

const comparable = (f, value) => {
  if (value === null || value === undefined || value === '') return '';
  if (f.kind === 'date') return values.isoDate(value instanceof Date ? value : new Date(value)) || '';
  if (f.kind === 'term') return values.termText(value) || '';
  if (f.kind === 'list') return (value || []).map((v) => v.toLowerCase()).join('|');
  return String(value);
};

const same = (f, a, b) => comparable(f, a) === comparable(f, b);

const display = (f, value) => (f.kind === 'secret' ? (value ? 'On file' : '') : values.displayValue(f.kind, value));

const canSeeField = (f, level) => (LEVELS[level] || 0) >= LEVELS[f.visibility];

const cleanValue = (key, raw) => {
  const f = BY_KEY.get(key);
  if (!f) return { problem: 'Unknown field.' };
  const listOk = f.kind === 'list' && Array.isArray(raw) && raw.every((item) => typeof item === 'string');
  if (raw !== null && raw !== undefined && typeof raw !== 'string' && !listOk) {
    return { problem: `${f.label} must be text.` };
  }
  if (typeof raw === 'string' && raw.length > 500) return { problem: `${f.label} is too long.` };
  return f.clean(raw ?? '');
};

const writeFor = (changes) => {
  const set = {};
  const unset = {};
  Object.entries(changes).forEach(([key, value]) => {
    const { path } = BY_KEY.get(key);
    if (value === null || value === undefined) unset[path] = 1;
    else set[path] = value;
  });
  return { set, unset };
};

module.exports = { FIELDS, BY_KEY, LEVELS, getPath, same, display, canSeeField, cleanValue, writeFor };
