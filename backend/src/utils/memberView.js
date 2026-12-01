const { User } = require('../models');
const { FIELDS, getPath, display, canSeeField } = require('./directoryFields');
const { isOpenNow } = require('./memberTerm');
const { photoUrl } = require('./photoUrl');
const { pledgeClassLabel } = require('./pledgeClass');
const { graduationLabel, presentGraduation } = require('./graduation');

const BROTHER_ROLES = ['brother', 'admin'];

const isBrotherRole = (role) => BROTHER_ROLES.includes(role);

const isSelf = (viewer, member) => String(viewer.id) === String(member._id);

const viewLevel = (viewer, member) => {
  if (viewer.role === 'admin' || isSelf(viewer, member)) return 'private';
  return isBrotherRole(viewer.role) ? 'brother' : 'all';
};

const canSeeMember = (viewer, member, now = new Date()) => {
  if (!member?.isActive) return false;
  if (!isBrotherRole(member.role)) return true;
  if (isBrotherRole(viewer.role) || isSelf(viewer, member)) return true;
  return isOpenNow(member, now);
};

const DETAIL_FIELDS = FIELDS.filter((f) => f.path.startsWith('directory.'));

const hasGtid = async (id) => Boolean(await User.exists({ _id: id, 'directory.gtidHash': { $exists: true } }));

const directoryFor = (member, level, gtidOnFile) =>
  Object.fromEntries(
    DETAIL_FIELDS.filter((f) => canSeeField(f, level)).map((f) => {
      if (f.kind === 'secret') return [f.key, Boolean(gtidOnFile)];
      const value = getPath(member, f.path);
      if (f.kind === 'list') return [f.key, value || []];
      return [f.key, display(f, value) || null];
    })
  );

const presentMember = (member, viewer, { resume = null, now = new Date(), gtidOnFile = false } = {}) => {
  const level = viewLevel(viewer, member);
  const ownsOrAdmin = level === 'private';
  const showResume = resume && (resume.listed !== false || ownsOrAdmin);
  return {
    id: String(member._id),
    firstName: member.firstName,
    lastName: member.lastName,
    name: `${member.firstName} ${member.lastName}`,
    altName: member.altName || null,
    role: member.role,
    email: member.email,
    photoUrl: photoUrl(member),
    pledgeClass: pledgeClassLabel(member.pledgeClass),
    graduation: graduationLabel(member.graduation),
    graduationTerm: presentGraduation(member.graduation),
    standing: member.standing || null,
    openToOneOnOnes: isBrotherRole(member.role) ? isOpenNow(member, now) : null,
    fromDirectory: Boolean(member.directory?.importedAt),
    directory: directoryFor(member, level, gtidOnFile),
    resume: showResume
      ? { id: String(resume._id), updatedAt: resume.updatedAt, listed: resume.listed !== false }
      : null,
    ...(viewer.role === 'admin' && { locks: member.directoryLocks || [], registered: Boolean(member.password) }),
  };
};

module.exports = { BROTHER_ROLES, isBrotherRole, viewLevel, canSeeMember, presentMember, hasGtid };
