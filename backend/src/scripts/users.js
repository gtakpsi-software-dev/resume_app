const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const mongoose = require('mongoose');
const connectDB = require('../config/database');
const { User } = require('../models');

const USAGE = [
  'Usage:',
  '  npm run users -- admin <email> [First Last]   make someone an admin (they must sign up first)',
  '  npm run users -- owner <email>                 make an admin an owner (only owners can add or remove admins)',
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

const makeOwner = async (email) => {
  if (!email) throw new Error(USAGE);
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) throw new Error(`${email} is not on the roster.`);
  if (!user.password) throw new Error(`${user.email} hasn't signed up yet.`);
  if (user.role !== 'admin' || !user.isActive) throw new Error(`${user.email} must be an active admin first: npm run users -- admin ${user.email}`);
  if (user.owner) {
    console.log(`${user.email} is already an owner.`);
    return;
  }
  user.owner = true;
  await user.save();
  console.log(`${user.email} is now an owner.`);
};

const migrate = async () => {
  const result = await User.updateMany({ role: 'member' }, { $set: { role: 'brother' } });
  console.log(`Converted ${result.modifiedCount} member accounts to brothers.`);
};

const run = async () => {
  const [command, ...args] = process.argv.slice(2);
  if (!['admin', 'owner', 'migrate'].includes(command)) throw new Error(USAGE);

  const conn = await connectDB();
  console.log(`Using ${conn.connection.host}/${conn.connection.name}`);
  if (command === 'admin') await makeAdmin(...args);
  else if (command === 'owner') await makeOwner(...args);
  else await migrate();
};

run()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
