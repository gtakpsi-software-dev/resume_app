const ALIAS = /\(([^()]*)\)|["“”]([^"“”]*)["“”]/g;
const OPEN_ALIAS = /\(([^()]*)$/;
const STRAY = /[()"“”]/g;

const PREVIOUS_NAME = /^(formerly|previously|née|nee)\s+|\s+(previously|formerly)$/i;
const EDGE_QUOTES = /^['‘’]+|['‘’]+$/g;

const squish = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
const trimName = (value) => squish(squish(value).replace(EDGE_QUOTES, ''));

const splitAlias = (value) => {
  const aliases = [];
  const keep = (inner) => {
    const alias = trimName(squish(String(inner).replace(STRAY, ' ')).replace(PREVIOUS_NAME, ''));
    if (alias) aliases.push(alias);
    return ' ';
  };
  const name = trimName(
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
