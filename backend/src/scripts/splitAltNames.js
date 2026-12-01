const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const mongoose = require('mongoose');
const connectDB = require('../config/database');
const { User, Alumni, AlumniChange } = require('../models');
const { splitPersonName } = require('../utils/personName');
const { importKey } = require('../utils/alumniNormalize');
const { diff } = require('../utils/alumniEdit');

const MARKS = /[()"“”]/;
const WHO = { byName: 'Name cleanup' };

const quoted = (value) => `"${value ?? ''}"`;
const describe = (before, after) =>
  `${quoted(before.firstName)} ${quoted(before.lastName)} -> ${quoted(after.firstName)} ${quoted(after.lastName)}` +
  (after.altName ? ` (also goes by ${quoted(after.altName)})` : '');

const planFor = (doc) => {
  if (!MARKS.test(`${doc.firstName} ${doc.lastName}`)) return null;
  const split = splitPersonName(doc.firstName, doc.lastName);
  if (!split.firstName || !split.lastName) return { skip: 'would leave a blank first or last name' };
  const altName = doc.altName || split.altName;
  return { firstName: split.firstName, lastName: split.lastName, ...(altName && { altName }) };
};

const planUsers = async () =>
  (await User.find({ $or: [{ firstName: MARKS }, { lastName: MARKS }] }).select('firstName lastName altName email').lean()).map((user) => ({
    user,
    next: planFor(user),
  }));

const planAlumni = async () => {
  const alumni = await Alumni.find({ $or: [{ firstName: MARKS }, { lastName: MARKS }] });
  return Promise.all(
    alumni.map(async (alum) => {
      const next = planFor(alum);
      if (!next || next.skip) return { alum, next };
      const key = importKey({ ...alum.toObject(), ...next });
      const clash = key !== alum.importKey && (await Alumni.exists({ importKey: key, _id: { $ne: alum._id } }));
      return { alum, next: { ...next, name: `${next.firstName} ${next.lastName}` }, key: clash ? alum.importKey : key, clash: Boolean(clash) };
    })
  );
};

const writeUser = ({ user, next }) => User.updateOne({ _id: user._id }, { $set: next });

const writeAlum = async ({ alum, next, key }) => {
  const changes = diff(alum.toObject(), next);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await Alumni.updateOne({ _id: alum._id }, { $set: { ...next, importKey: key } }, { session });
      if (changes.length) await AlumniChange.create([{ alum: alum._id, action: 'updated', changes, source: 'editor', ...WHO }], { session });
    });
  } finally {
    await session.endSession();
  }
};

const report = (label, rows, line) => {
  console.log(`${label}: ${rows.length}`);
  rows.forEach((row) => console.log(`  ${line(row)}`));
};

const run = async () => {
  const write = process.argv.includes('--write');
  await connectDB();
  console.log(`Database: ${mongoose.connection.host}/${mongoose.connection.name}`);

  const users = await planUsers();
  const alumni = await planAlumni();
  const userFix = users.filter((u) => u.next && !u.next.skip);
  const alumFix = alumni.filter((a) => a.next && !a.next.skip);

  report('Users', userFix, ({ user, next }) => `${user.email}: ${describe(user, next)}`);
  report('Alumni', alumFix, ({ alum, next, clash }) => `${alum._id}: ${describe(alum, next)}${clash ? ' [import key kept, another record already has the new one]' : ''}`);
  const skipped = [...users, ...alumni].filter((row) => row.next?.skip);
  if (skipped.length) report('Skipped', skipped, (row) => `${(row.user || row.alum)._id}: ${row.next.skip}`);

  if (!write) {
    console.log('Dry run only. Re-run with --write to save these changes.');
    return;
  }
  for (const row of userFix) await writeUser(row);
  for (const row of alumFix) await writeAlum(row);
  console.log(`Saved ${userFix.length} users and ${alumFix.length} alumni.`);
};

run()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
