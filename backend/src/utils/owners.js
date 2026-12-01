const { User } = require('../models');

const ACTIVE_OWNER = { role: 'admin', owner: true, isActive: true };
const NO_OWNER = 'The chapter needs at least one active owner.';
const OWNERS_ONLY = 'Only owners can add or remove admins.';

const changesAccess = (set) => set.role !== undefined || set.isActive !== undefined || set.owner !== undefined;

const dropsOwnership = (set) => set.owner === false || (set.role !== undefined && set.role !== 'admin') || set.isActive === false;

const isActiveOwner = (user) => user.role === 'admin' && Boolean(user.owner) && user.isActive !== false;

const ownersRemainWithout = (ids) => User.exists({ _id: { $nin: ids }, ...ACTIVE_OWNER });

const ownerProblem = async (actor, ids, set) => {
  const targets = await User.find({ _id: { $in: ids } }).select('role owner isActive').lean();
  const touchesAdmins = targets.some((t) => t.role === 'admin') && changesAccess(set);
  if ((set.role === 'admin' || set.owner !== undefined || touchesAdmins) && !actor.isOwner) {
    return { status: 403, message: OWNERS_ONLY };
  }
  if (set.owner === true && set.role !== 'admin' && targets.some((t) => t.role !== 'admin')) {
    return { status: 400, message: 'Make them an admin before making them an owner.' };
  }
  const losing = dropsOwnership(set) ? targets.filter(isActiveOwner) : [];
  if (losing.length && !(await ownersRemainWithout(ids))) return { status: 400, message: NO_OWNER };
  return { losing };
};

module.exports = { ACTIVE_OWNER, NO_OWNER, OWNERS_ONLY, isActiveOwner, ownerProblem, ownersRemainWithout };
