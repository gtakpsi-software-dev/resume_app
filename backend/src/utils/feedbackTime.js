const DAY_MS = 24 * 60 * 60 * 1000;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

const isTimezone = (tz) => {
  if (typeof tz !== 'string' || !tz) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const parseDate = (value) => {
  const match = DATE.exec(typeof value === 'string' ? value.trim() : '');
  if (!match) return null;
  const [y, m, d] = match.slice(1).map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d ? { y, m, d } : null;
};

const parseTime = (value) => {
  const match = TIME.exec(typeof value === 'string' ? value.trim() : '');
  return match ? { h: Number(match[1]), mi: Number(match[2]) } : null;
};

const offsetAt = (instant, tz) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(new Date(instant))
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)])
  );
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUtc - Math.floor(instant / 1000) * 1000;
};

const zonedInstant = ({ y, m, d }, { h, mi }, tz) => {
  const wall = Date.UTC(y, m - 1, d, h, mi);
  let instant = wall - offsetAt(wall, tz);
  instant = wall - offsetAt(instant, tz);
  return new Date(instant);
};

const shiftDays = ({ y, m, d }, days) => {
  const at = new Date(Date.UTC(y, m - 1, d) + days * DAY_MS);
  return { y: at.getUTCFullYear(), m: at.getUTCMonth() + 1, d: at.getUTCDate() };
};

const weekdayOf = ({ y, m, d }) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();

const dateString = ({ y, m, d }) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const dateOnly = (date) => {
  const at = new Date(date);
  return { y: at.getUTCFullYear(), m: at.getUTCMonth() + 1, d: at.getUTCDate() };
};

const storedDate = (parts) => new Date(Date.UTC(parts.y, parts.m - 1, parts.d, 12));

const deadlineFor = (chapter, term) => {
  const back = (weekdayOf(chapter) - term.deadlineWeekday + 7) % 7;
  return zonedInstant(shiftDays(chapter, -back), parseTime(term.deadlineTime) || { h: 12, mi: 0 }, term.timezone);
};

const startOfDay = (parts, tz) => zonedInstant(parts, { h: 0, mi: 0 }, tz);

module.exports = {
  DAY_MS,
  isTimezone,
  parseDate,
  parseTime,
  zonedInstant,
  shiftDays,
  dateString,
  dateOnly,
  storedDate,
  deadlineFor,
  startOfDay,
};
