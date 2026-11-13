const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const mongoose = require('mongoose');
const connectDB = require('../config/database');
const { User } = require('../models');

const USAGE = [
  'Usage:',
  '  npm run users -- admin <email> [First Last]   make someone an admin (they must sign up first)',
  '  npm run users -- migrate                      turn old member accounts into brothers',
].join('\n');

const makeAdmin = async (email, firstName, lastName) => {
  if (!email) throw new Error(USAGE);
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing?.password) {
    existing.role = 'admin';
    existing.isActive = true;
    await existing.save();
    console.log(`${existing.email} is now an admin.`);
    return;
  }
  if (existing) throw new Error(`${existing.email} hasn't signed up yet. Register on the site first, then run this again.`);
  if (!firstName || !lastName) throw new Error(`${email} is not on the roster yet. Add their name: npm run users -- admin ${email} First Last`);
  await User.create({ email, firstName, lastName, role: 'brother' });
  console.log(`Added ${email} to the roster. Register on the site with that email, then run this command again to make them an admin.`);
};

const migrate = async () => {
  const result = await User.updateMany({ role: 'member' }, { $set: { role: 'brother' } });
  console.log(`Converted ${result.modifiedCount} member accounts to brothers.`);
};

const run = async () => {
  const [command, ...args] = process.argv.slice(2);
  if (!['admin', 'migrate'].includes(command)) throw new Error(USAGE);

  const conn = await connectDB();
  console.log(`Using ${conn.connection.host}/${conn.connection.name}`);
  if (command === 'admin') await makeAdmin(...args);
  else await migrate();
};

run()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
