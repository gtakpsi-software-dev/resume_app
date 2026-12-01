const { parse } = require('csv-parse/sync');
const values = require('./directoryValues');
const { BY_KEY } = require('./directoryFields');
const { splitPersonName } = require('./personName');

const MAX_ROWS = 1000;

const HEADER_KEYS = {
  first: 'firstName',
  'first name': 'firstName',
  last: 'lastName',
  'last name': 'lastName',
  status: 'status',
  directorships: 'directorships',
  directorship: 'directorships',
  major: 'major',
  'pledge semester': 'pledgeClass',
  'pledge class': 'pledgeClass',
  pc: 'pledgeClass',
  year: 'standing',
  'intended graduation semester': 'graduation',
  'graduation semester': 'graduation',
  graduation: 'graduation',
  house: 'house',
  family: 'family',
  'phone number': 'phone',
  phone: 'phone',
  'dietary restrictions': 'dietary',
  'personal email': 'email',
  email: 'email',
  'georgia tech email': 'gtEmail',
  'gt email': 'gtEmail',
  'linkedin url': 'linkedin',
  linkedin: 'linkedin',
  'gtid number': 'gtid',
  gtid: 'gtid',
  'gt username': 'gtUsername',
  gender: 'gender',
  birthday: 'birthday',
  hometown: 'hometown',
  'venmo username': 'venmo',
  venmo: 'venmo',
  zelle: 'zelle',
};

const HEADERS = new Map(Object.entries(HEADER_KEYS));

const REQUIRED = [
  ['firstName', 'First'],
  ['lastName', 'Last'],
  ['email', 'Personal Email'],
];

const headerKey = (cell) => HEADERS.get(String(cell || '').replace(/\s+/g, ' ').trim().toLowerCase());

const columnsOf = (header) => {
  const columns = {};
  header.forEach((cell, index) => {
    const key = headerKey(cell);
    if (key && columns[key] === undefined) columns[key] = index;
  });
  return columns;
};

const delimiterOf = (text) => (String(text).split(/\r?\n/, 1)[0].includes('\t') ? '\t' : ',');

const readRows = (text) =>
  parse(String(text || ''), {
    delimiter: delimiterOf(text),
    relax_column_count: true,
    relax_quotes: true,
    skip_empty_lines: true,
    bom: true,
  });

const SHEET_FIELDS = ['directorships', 'major', 'house', 'family', 'phone', 'dietary', 'gtEmail', 'linkedin', 'gtUsername', 'gender', 'birthday', 'hometown', 'venmo', 'zelle', 'pledgeClass', 'standing', 'graduation'];

const readStatus = (raw, note) => {
  const parsed = values.parseStatus(raw);
  if (parsed === undefined) note(`Couldn't read status "${values.text(raw)}", left blank`);
  return parsed ? { status: parsed.status, tier: parsed.tier } : { status: null, tier: null };
};

const readGtid = (raw, note) => {
  const gtid = values.normalizeGtid(raw);
  if (gtid === undefined) note("GTID isn't 9 digits, kept what was there");
  return gtid ? values.hashGtid(gtid) : null;
};

const readField = (key, raw, note) => {
  const result = BY_KEY.get(key).clean(raw ?? '');
  if (result.problem) {
    note(`${BY_KEY.get(key).label}: ${result.problem.replace(/\.$/, '')}, left blank`);
    return null;
  }
  if (result.unusual) note(`House "${result.value}" isn't one of the usual houses`);
  return result.value;
};

const readPerson = (row, columns, line) => {
  const at = (key) => (columns[key] === undefined ? '' : row[columns[key]]);
  const notes = [];
  const note = (reason) => notes.push(reason);
  const email = values.text(at('email')).toLowerCase();
  const { firstName, lastName, altName } = splitPersonName(values.text(at('firstName')).slice(0, 120), values.text(at('lastName')).slice(0, 120));

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { skip: { line, reason: 'No valid personal email' } };
  if (!firstName || !lastName) return { skip: { line, email, reason: 'Missing first or last name' } };

  const fields = { firstName: firstName.slice(0, 80), lastName: lastName.slice(0, 80), ...(altName && { altName: altName.slice(0, 80) }), ...readStatus(at('status'), note) };
  if (columns.gtid !== undefined && values.gtidKey()) fields.gtid = readGtid(at('gtid'), note);
  SHEET_FIELDS.filter((key) => columns[key] !== undefined).forEach((key) => {
    fields[key] = readField(key, at(key), note);
  });
  if (columns.status === undefined) {
    delete fields.status;
    delete fields.tier;
  }
  return { person: { line, email, fields }, notes: notes.map((reason) => ({ line, email, reason })) };
};

const parseDirectory = (text) => {
  const rows = readRows(text);
  if (!rows.length) throw new Error('The file is empty.');
  const columns = columnsOf(rows[0]);
  const missing = REQUIRED.filter(([key]) => columns[key] === undefined).map(([, label]) => label);
  if (missing.length) throw new Error(`Missing columns: ${missing.join(', ')}. Upload the Brothers tab with its header row.`);
  const body = rows.slice(1);
  if (body.length > MAX_ROWS) throw new Error(`That's more than ${MAX_ROWS} rows.`);

  const people = [];
  const skipped = [];
  const notes = [];
  const seen = new Set();
  body.forEach((row, index) => {
    const line = index + 2;
    const read = readPerson(row, columns, line);
    if (read.skip) return skipped.push(read.skip);
    if (seen.has(read.person.email)) return skipped.push({ line, email: read.person.email, reason: 'Listed twice' });
    seen.add(read.person.email);
    people.push(read.person);
    notes.push(...read.notes);
  });

  const warnings = [];
  if (columns.gtid !== undefined && !values.gtidKey()) warnings.push("GTIDs weren't saved because GTID_HASH_KEY isn't set on the server.");
  return { people, skipped, notes, warnings, columns: Object.keys(columns) };
};

module.exports = { parseDirectory };
