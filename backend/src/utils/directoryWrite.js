const { User, Resume } = require('../models');
const { FIELDS, BY_KEY, getPath, same, display, writeFor } = require('./directoryFields');

const EDITABLE = FIELDS.filter((f) => f.key !== 'gtid');

const editableValues = (user, gtidOnFile) => ({
  ...Object.fromEntries(EDITABLE.map((f) => [f.key, display(f, getPath(user, f.path))])),
  gtid: Boolean(gtidOnFile),
});

const changedOnly = (user, changes) =>
  Object.fromEntries(
    Object.entries(changes).filter(([key, value]) => key === 'gtid' || !same(BY_KEY.get(key), getPath(user, BY_KEY.get(key).path), value))
  );

const syncResume = async (user, changes) => {
  const set = {};
  if ('firstName' in changes || 'lastName' in changes) {
    set.name = `${changes.firstName ?? user.firstName} ${changes.lastName ?? user.lastName}`;
  }
  if (changes.graduation?.year) set.graduationYear = String(changes.graduation.year);
  if (Object.keys(set).length) await Resume.updateMany({ owner: user._id, isActive: true }, { $set: set });
};

const applyFields = async (user, changes, { lock = [], unlock = [] } = {}) => {
  const { set, unset } = writeFor(changes);
  const locks = new Set(user.directoryLocks || []);
  lock.forEach((key) => locks.add(key));
  unlock.forEach((key) => locks.delete(key));
  if (locks.size) set.directoryLocks = [...locks];
  else unset.directoryLocks = 1;
  await User.updateOne(
    { _id: user._id },
    { ...(Object.keys(set).length && { $set: set }), ...(Object.keys(unset).length && { $unset: unset }) }
  );
  await syncResume(user, changes);
};

module.exports = { EDITABLE, editableValues, changedOnly, applyFields };
