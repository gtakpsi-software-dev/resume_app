const ALIAS = /\(([^()]*)\)|["“”]([^"“”]*)["“”]/g;
const OPEN_ALIAS = /\(([^()]*)$/;
const STRAY = /[()"“”]/g;

const squish = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();

const splitAlias = (value) => {
  const aliases = [];
  const keep = (inner) => {
    const alias = squish(String(inner).replace(STRAY, ' '));
    if (alias) aliases.push(alias);
    return ' ';
  };
  const name = squish(
    squish(value)
      .replace(ALIAS, (_, paren, quoted) => keep(paren ?? quoted))
      .replace(OPEN_ALIAS, (_, inner) => keep(inner))
      .replace(STRAY, ' ')
  );
  return { name, aliases };
};

const splitPersonName = (firstName, lastName) => {
  const first = splitAlias(firstName);
  const last = splitAlias(lastName);
  const firstAliases = [...first.aliases];
  const lastAliases = [...last.aliases];
  const cleanFirst = first.name || firstAliases.shift() || '';
  const cleanLast = last.name || lastAliases.shift() || '';
  const aliases = [...firstAliases, ...lastAliases];
  return { firstName: cleanFirst, lastName: cleanLast, altName: aliases.length ? aliases.join(', ') : null };
};

module.exports = { splitAlias, splitPersonName, squish };
