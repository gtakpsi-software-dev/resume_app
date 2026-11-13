const { parse } = require('csv-parse/sync');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLE_WORDS = [
  ['pledge', /\b(pledge|associate|new member|candidate)s?\b/i],
  ['brother', /\b(brother|active|initiated|member)s?\b/i],
];
const NEGATED = /\b(not|non|former|inactive|ex|uninitiated|alum|alumn[aiu]s?)\b/i;
const HEADERS = {
  email: /e-?mail/i,
  firstName: /first/i,
  lastName: /last|surname/i,
  role: /role|status|standing|type/i,
  name: /name/i,
};

const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, 80);

const roleFrom = (value) => (NEGATED.test(value) ? null : ROLE_WORDS.find(([, rule]) => rule.test(value))?.[0] || null);

const splitName = (full) => {
  const parts = clean(full).split(' ');
  return parts.length > 1 ? [parts.slice(0, -1).join(' '), parts.at(-1)] : [parts[0] || '', ''];
};

const headerColumns = (row) => {
  if (!row.some((cell) => HEADERS.email.test(cell))) return null;
  const columns = {};
  row.forEach((cell, index) => {
    const key = Object.keys(HEADERS).find((k) => HEADERS[k].test(cell));
    if (key && columns[key] === undefined) columns[key] = index;
  });
  return columns;
};

const fromHeader = (row, columns) => {
  const at = (key) => (columns[key] === undefined ? '' : clean(row[columns[key]]));
  const [first, last] = at('firstName') || at('lastName') ? [at('firstName'), at('lastName')] : splitName(at('name'));
  return { email: at('email'), firstName: first, lastName: last, roleText: at('role') };
};

const fromCells = (row) => {
  const cells = row.map(clean).filter(Boolean);
  const email = cells.find((cell) => cell.includes('@')) || '';
  const roleText = cells.find((cell) => cell !== email && (roleFrom(cell) || NEGATED.test(cell))) || '';
  const names = cells.filter((cell) => cell !== email && cell !== roleText);
  const [first, last] = names.length > 1 ? names : splitName(names[0]);
  return { email, firstName: first, lastName: last, roleText };
};

const parseRoster = (text, defaultRole) => {
  const rows = parse(String(text || ''), {
    delimiter: [',', '\t'],
    relax_column_count: true,
    relax_quotes: true,
    skip_empty_lines: true,
    bom: true,
  });
  const columns = rows.length ? headerColumns(rows[0]) : null;
  const body = columns ? rows.slice(1) : rows;
  const offset = columns ? 2 : 1;

  const people = [];
  const skipped = [];
  const seen = new Set();

  body.forEach((row, index) => {
    const line = index + offset;
    const { email, firstName, lastName, roleText } = columns ? fromHeader(row, columns) : fromCells(row);
    const normalized = email.toLowerCase();

    if (!EMAIL.test(normalized)) return skipped.push({ line, reason: 'No valid email' });
    if (!firstName || !lastName) return skipped.push({ line, email: normalized, reason: 'Missing first or last name' });
    if (seen.has(normalized)) return skipped.push({ line, email: normalized, reason: 'Listed twice' });
    if (NEGATED.test(roleText)) return skipped.push({ line, email: normalized, reason: 'Not an active member' });

    seen.add(normalized);
    people.push({ email: normalized, firstName, lastName, role: roleFrom(roleText) || defaultRole });
  });

  return { people, skipped };
};

module.exports = { parseRoster, clean, EMAIL };
