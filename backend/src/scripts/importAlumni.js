const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const fs = require('fs');
const mongoose = require('mongoose');
const { parse } = require('csv-parse/sync');
const connectDB = require('../config/database');
const { Alumni, AlumniChange } = require('../models');
const { normalizeRow } = require('../utils/alumniNormalize');
const { embedMissing, isEnabled } = require('../utils/alumniEmbedding');

const EXPECTED = [
  'First Name', 'Last Name', 'Industry', 'Company/School Name', 'Current Position', 'Email Address',
  'Phone Helper Column', 'Phone #', 'LinkedIn Helper Column', 'LinkedIn', 'Graduating Class', 'Major',
  'AKPsi Pledge Class', 'AKPsi History', 'City', 'State',
];

const count = (alumni, pick) => alumni.filter(pick).length;

const run = async () => {
  const [file, flag] = process.argv.slice(2);
  if (!file) throw new Error('Usage: npm run alumni:import -- <file.csv> [--write]');
  const write = flag === '--write';

  const rows = parse(fs.readFileSync(file), { columns: true, bom: true, skip_empty_lines: true, trim: true });
  const missing = EXPECTED.filter((h) => !(h in (rows[0] || {})));
  if (missing.length) throw new Error(`CSV is missing columns: ${missing.join(', ')}`);

  const alumni = rows.map(normalizeRow).filter((a) => a.name);

  const byName = new Map();
  alumni.forEach((a) => {
    const key = a.name.toLowerCase();
    byName.set(key, (byName.get(key) || 0) + 1);
  });
  alumni.forEach((a) => {
    a.possibleDuplicate = byName.get(a.name.toLowerCase()) > 1;
  });

  const unique = new Map(alumni.map((a) => [a.importKey, a]));

  console.log(`Rows read: ${rows.length}`);
  console.log(`Alumni to import: ${unique.size} (${alumni.length - unique.size} rows collapsed by identical key)`);
  console.log(`Deceased: ${count(alumni, (a) => a.status === 'deceased')}, retired: ${count(alumni, (a) => a.status === 'retired')}`);
  console.log(`With email: ${count(alumni, (a) => a.email)}, phone: ${count(alumni, (a) => a.phone)}, LinkedIn: ${count(alumni, (a) => a.linkedin)}`);
  console.log(`With graduation: ${count(alumni, (a) => a.graduation)}, pledge class: ${count(alumni, (a) => a.pledgeClass)}`);
  console.log(`With industry: ${count(alumni, (a) => a.industry)}, major: ${count(alumni, (a) => a.major)}, location: ${count(alumni, (a) => a.region)}`);
  console.log(`Possible duplicate names: ${count(alumni, (a) => a.possibleDuplicate)}`);

  if (!write) {
    console.log('Dry run only. Re-run with --write to save to the database.');
    return;
  }

  const conn = await connectDB();
  console.log(`Writing to ${conn.connection.host}/${conn.connection.name}`);

  const editedIds = await AlumniChange.distinct('alum');
  const edited = new Set(
    (await Alumni.find({ _id: { $in: editedIds } }).select('importKey').lean()).map((a) => a.importKey)
  );
  const emailChanges = await AlumniChange.find({ 'changes.field': 'email' }).select('changes').lean();
  const oldEmails = new Set(
    emailChanges.flatMap((c) => c.changes.filter((x) => x.field === 'email' && x.from).map((x) => String(x.from).toLowerCase()))
  );
  const toWrite = [...unique.values()].filter((a) => !edited.has(a.importKey) && !(a.email && oldEmails.has(a.email)));

  const result = toWrite.length
    ? await Alumni.bulkWrite(
        toWrite.map((a) => ({ updateOne: { filter: { importKey: a.importKey }, update: { $set: a }, upsert: true } }))
      )
    : { upsertedCount: 0, matchedCount: 0 };
  console.log(`New alumni: ${result.upsertedCount}, already present and refreshed: ${result.matchedCount}`);
  console.log(`Skipped because they were edited in the app: ${unique.size - toWrite.length}`);
  if (!isEnabled()) return console.log('VOYAGE_API_KEY is not set, so search embeddings were not updated.');
  const { stale, embedded } = await embedMissing();
  console.log(`Search embeddings updated: ${embedded} of ${stale} that changed`);
};

run()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
