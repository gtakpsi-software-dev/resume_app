const { BY_KEY, getPath, same } = require('./directoryFields');

const fullName = (person) => `${person.firstName} ${person.lastName}`.toLowerCase();

const brief = (user) => ({ id: String(user._id), name: `${user.firstName} ${user.lastName}`, email: user.email, role: user.role });

const fieldChanges = (fields, user) => {
  const set = {};
  const unset = {};
  const changed = [];
  const kept = [];
  const unlock = [];
  const locks = new Set(user.directoryLocks || []);

  Object.entries(fields).forEach(([key, value]) => {
    const f = BY_KEY.get(key);
    const current = getPath(user, f.path);
    const blank = value === null || value === undefined;
    if (blank && !f.clearOnBlank) return;
    if (same(f, current, value)) {
      if (locks.has(key)) unlock.push(key);
      return;
    }
    if (locks.has(key)) return kept.push(f.label);
    if (blank) unset[f.path] = 1;
    else set[f.path] = value;
    changed.push(f.label);
  });
  return { set, unset, changed, kept, unlock };
};

const accessReview = (user) => {
  const set = {};
  const review = [];
  if (user.role === 'pledge') {
    set.role = 'brother';
    review.push('pledge in app');
  }
  if (!user.isActive) {
    set.isActive = true;
    review.push('inactive in app');
  }
  return { set, review };
};

const newDocument = (person, now) => {
  const doc = { email: person.email, role: 'brother', directory: { importedAt: now } };
  Object.entries(person.fields).forEach(([key, value]) => {
    if (value === null || value === undefined) return;
    const parts = BY_KEY.get(key).path.split('.');
    if (parts.length === 1) doc[parts[0]] = value;
    else doc.directory[parts[1]] = value;
  });
  return doc;
};

const nameClash = (person, byName, matchedIds) => {
  const others = (byName.get(fullName(person.fields)) || []).filter((u) => !matchedIds.has(String(u._id)));
  return others.length ? others[0] : null;
};

const planDirectory = (people, existing, now = new Date()) => {
  const byEmail = new Map(existing.map((u) => [u.email, u]));
  const byName = new Map();
  existing.forEach((u) => byName.set(fullName(u), [...(byName.get(fullName(u)) || []), u]));

  const claimed = new Set();
  const matches = people.map((person) => {
    const user = byEmail.get(person.email);
    if (!user) {
      const possible = person.fields.gtEmail && byEmail.get(person.fields.gtEmail);
      return { person, user: null, possible: possible || null };
    }
    const id = String(user._id);
    if (claimed.has(id)) return { person, user, duplicate: true };
    claimed.add(id);
    return { person, user };
  });
  const matchedIds = new Set([...claimed, ...matches.filter((m) => m.possible).map((m) => String(m.possible._id))]);

  const added = [];
  const updated = [];
  const skipped = [];
  const possibleMatches = [];
  const touched = [];
  let unchanged = 0;

  matches.forEach(({ person, user, duplicate, possible }) => {
    if (duplicate) {
      return skipped.push({ line: person.line, email: person.email, reason: `Another row already matches ${user.email}` });
    }
    if (possible) {
      return possibleMatches.push({
        line: person.line,
        email: person.email,
        name: `${person.fields.firstName} ${person.fields.lastName}`,
        match: brief(possible),
      });
    }
    if (!user) {
      const clash = nameClash(person, byName, matchedIds);
      if (clash) {
        return skipped.push({
          line: person.line,
          email: person.email,
          reason: `Same name as ${clash.email} on People. Fix the email in the sheet or on People so they aren't added twice.`,
        });
      }
      return added.push({ person, document: newDocument(person, now) });
    }
    touched.push(user._id);
    const fields = fieldChanges(person.fields, user);
    const access = accessReview(user);
    if (!fields.changed.length && !fields.unlock.length && !access.review.length) {
      if (fields.kept.length) updated.push({ user, person, update: null, access: null, changes: [], kept: fields.kept, review: [] });
      else unchanged += 1;
      return;
    }
    const hasFieldUpdate = fields.changed.length || fields.unlock.length;
    const update = hasFieldUpdate
      ? {
          ...(Object.keys(fields.set).length && { $set: fields.set }),
          ...(Object.keys(fields.unset).length && { $unset: fields.unset }),
          ...(fields.unlock.length && { $pull: { directoryLocks: { $in: fields.unlock } } }),
        }
      : null;
    updated.push({
      user,
      person,
      update,
      access: access.review.length ? access.set : null,
      changes: fields.changed,
      kept: fields.kept,
      review: access.review,
    });
  });

  return { added, updated, unchanged, skipped, possibleMatches, touched };
};

module.exports = { planDirectory, brief };
