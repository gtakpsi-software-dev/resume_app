const ALIAS = /\([^()]*\)|\([^()\s]*|["“”][^"“”]*["“”]|["“”][^"“”\s]*/g;
const SIGN = /[\p{L}\p{N}]/u;

const letter = (word) => (word.match(SIGN) || [""])[0].toUpperCase();
const wordsOf = (text) => text.split(/\s+/).filter((word) => SIGN.test(word));

export default function initials(name = "") {
  const text = String(name ?? "");
  const words = wordsOf(text.replace(ALIAS, " "));
  const list = words.length ? words : wordsOf(text);
  if (!list.length) return "?";
  return list.length === 1 ? letter(list[0]) : `${letter(list[0])}${letter(list[list.length - 1])}`;
}
