const mongoose = require('mongoose');
const { User } = require('../models');
const { ROLES } = require('../models/User');
const { parseRoster, clean, EMAIL } = require('../utils/roster');

const MAX_BULK = 500;
const DUPLICATE_KEY = 11000;

const onlyDuplicates = (error) =>
  error.code === DUPLICATE_KEY || (error.writeErrors?.length > 0 && error.writeErrors.every((e) => e.code === DUPLICATE_KEY));

const present = (user) => ({
  id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  role: user.role,
  alumniEditor: Boolean(user.alumniEditor),
  isActive: user.isActive,
  registered: Boolean(user.password),
  createdAt: user.createdAt,
});

const brief = (user) => ({ id: user._id, name: `${user.firstName} ${user.lastName}`, email: user.email, role: user.role });

const listUsers = async (req, res) => {
  try {
    const users = await User.find().sort({ lastName: 1, firstName: 1 }).lean();
    res.status(200).json({ error: false, data: users.map(present) });
  } catch (error) {
    console.error('List users error:', error);
    res.status(500).json({ error: true, message: 'Error loading people.' });
  }
};

const addUser = async (req, res) => {
  try {
    const email = clean(req.body.email).toLowerCase();
    const firstName = clean(req.body.firstName);
    const lastName = clean(req.body.lastName);
    const role = ROLES.includes(req.body.role) ? req.body.role : null;

    if (!EMAIL.test(email)) return res.status(400).json({ error: true, message: 'Enter a valid email.' });
    if (!firstName || !lastName) return res.status(400).json({ error: true, message: 'First and last name are required.' });
    if (!role) return res.status(400).json({ error: true, message: 'Choose a role.' });
    if (role === 'admin') {
      return res.status(400).json({ error: true, message: 'Add them as a brother, then make them an admin once they sign up.' });
    }

    const user = await User.create({ email, firstName, lastName, role });
    res.status(201).json({ error: false, data: present(user) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: true, message: 'That email is already on the roster.' });
    }
    console.error('Add user error:', error);
    res.status(500).json({ error: true, message: 'Error adding person.' });
  }
};

const planImport = (people, existing, actorId) => {
  const byEmail = new Map(existing.map((user) => [user.email, user]));
  const added = [];
  const updated = [];
  let unchanged = 0;

  people.forEach((person) => {
    const user = byEmail.get(person.email);
    if (!user) return added.push(person);
    if (user.role === 'admin') return unchanged++;

    const set = {};
    const changes = [];
    if (user.role !== person.role) {
      set.role = person.role;
      changes.push(`${user.role} → ${person.role}`);
    }
    if (!user.isActive) {
      set.isActive = true;
      changes.push('access restored');
    }
    if (!user.password && (user.firstName !== person.firstName || user.lastName !== person.lastName)) {
      set.firstName = person.firstName;
      set.lastName = person.lastName;
      changes.push('name updated');
    }
    if (String(user._id) === actorId || !changes.length) return unchanged++;
    const filter = { _id: user._id, role: user.role, ...(set.firstName && { password: { $exists: false } }) };
    updated.push({ filter, ...person, set, changes });
  });

  return { added, updated, unchanged };
};

const importRoster = async (req, res) => {
  try {
    const defaultRole = ['pledge', 'brother'].includes(req.body.role) ? req.body.role : null;
    if (!defaultRole) return res.status(400).json({ error: true, message: 'Choose who this roster is for.' });

    let parsed;
    try {
      parsed = parseRoster(typeof req.body.text === 'string' ? req.body.text : '', defaultRole);
    } catch (error) {
      return res.status(400).json({ error: true, message: `Couldn't read that roster: ${error.message}` });
    }
    const { people, skipped } = parsed;
    if (!people.length) {
      return res.status(400).json({ error: true, message: 'No rows with a name and email were found.', data: { skipped } });
    }

    const existing = await User.find({ email: { $in: people.map((p) => p.email) } }).lean();
    const { added, updated, unchanged } = planImport(people, existing, req.user.id);

    const listed = new Set(people.map((p) => p.email));
    const notListed = await User.find({ isActive: true, role: defaultRole, email: { $nin: [...listed] } })
      .sort({ lastName: 1, firstName: 1 })
      .lean();

    if (req.body.dryRun === false) {
      await User.bulkWrite(
        [
          ...added.map((person) => ({ insertOne: { document: person } })),
          ...updated.map(({ filter, set }) => ({ updateOne: { filter, update: { $set: set } } })),
        ],
        { ordered: false }
      ).catch((error) => {
        if (!onlyDuplicates(error)) throw error;
      });
    }

    res.status(200).json({
      error: false,
      data: {
        saved: req.body.dryRun === false,
        added,
        updated: updated.map(({ filter, set, ...rest }) => ({ id: filter._id, ...rest })),
        unchanged,
        skipped,
        notListed: notListed.map(brief),
      },
    });
  } catch (error) {
    console.error('Import roster error:', error);
    res.status(500).json({ error: true, message: 'Error reading roster.' });
  }
};

const updateUsers = async (req, res) => {
  try {
    const raw = Array.isArray(req.body.ids) ? req.body.ids.map(String) : [];
    const { role, isActive, alumniEditor } = req.body;

    if (!raw.length || raw.length > MAX_BULK || !raw.every((id) => mongoose.isValidObjectId(id))) {
      return res.status(400).json({ error: true, message: 'Select who to update.' });
    }
    const ids = [...new Set(raw.map((id) => String(new mongoose.Types.ObjectId(id))))];
    if (ids.includes(String(req.user.id))) {
      return res.status(400).json({ error: true, message: "You can't change your own access." });
    }

    const set = {};
    if (role !== undefined) {
      if (!ROLES.includes(role)) return res.status(400).json({ error: true, message: 'Unknown role.' });
      set.role = role;
    }
    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') return res.status(400).json({ error: true, message: 'Unknown access change.' });
      set.isActive = isActive;
    }
    if (alumniEditor !== undefined) {
      if (typeof alumniEditor !== 'boolean') return res.status(400).json({ error: true, message: 'Unknown access change.' });
      set.alumniEditor = alumniEditor;
    }
    if (!Object.keys(set).length) return res.status(400).json({ error: true, message: 'Nothing to change.' });

    if (set.role === 'admin' && (await User.exists({ _id: { $in: ids }, password: { $exists: false } }))) {
      return res.status(400).json({ error: true, message: 'Only people who have signed up can be made admins.' });
    }

    const removesAdmin = (set.role !== undefined && set.role !== 'admin') || set.isActive === false;
    const admins = removesAdmin
      ? await User.find({ _id: { $in: ids }, role: 'admin', isActive: true }).select('_id').lean()
      : [];
    if (admins.length && !(await User.exists({ _id: { $nin: ids }, role: 'admin', isActive: true }))) {
      return res.status(400).json({ error: true, message: 'The chapter needs at least one active admin.' });
    }

    const result = await User.updateMany(
      { _id: { $in: ids } },
      { $set: set, ...(set.isActive === false && { $inc: { tokenVersion: 1 } }) }
    );

    if (admins.length && !(await User.exists({ role: 'admin', isActive: true }))) {
      await User.updateMany({ _id: { $in: admins.map((a) => a._id) } }, { $set: { role: 'admin', isActive: true } });
      return res.status(409).json({ error: true, message: 'The chapter needs at least one active admin. Nothing was changed.' });
    }

    res.status(200).json({ error: false, data: { updated: result.modifiedCount } });
  } catch (error) {
    console.error('Update users error:', error);
    res.status(500).json({ error: true, message: 'Error updating people.' });
  }
};

module.exports = { listUsers, addUser, importRoster, updateUsers };
