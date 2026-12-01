const { TYPES, SECTIONS } = require('./feedbackRubric');

const MIN_SAMPLE = 3;
const DECIDE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

const zeroes = () => Object.fromEntries(TYPES.map((type) => [type, 0]));
const quotaOf = (quota) => Object.fromEntries(TYPES.map((type) => [type, Math.max(0, Number(quota?.[type]) || 0)]));
const isZero = (quota) => TYPES.every((type) => !quota[type]);
const key = (id) => String(id);

const counts = (doc) => doc.mode !== 'virtual' || doc.virtualStatus === 'approved';
const isPending = (doc) => doc.mode === 'virtual' && doc.virtualStatus === 'pending';
const isRejected = (doc) => doc.virtualStatus === 'rejected';
const isClosed = (week, now) => new Date(week.deadline) < now;
const canDecide = (week, now) => new Date(week.deadline).getTime() + DECIDE_DAYS * DAY_MS >= now.getTime();
const distinctBrothers = (docs) => new Set(docs.map((d) => key(d.brother))).size;

const emptySums = () => ({
  rated: 0,
  brothers: new Set(),
  sums: Object.fromEntries(SECTIONS.map((s) => [s.key, Object.fromEntries(s.metrics.map((m) => [m.key, 0]))])),
});

const addRatings = (acc, ratings, brother) => {
  acc.rated += 1;
  acc.brothers.add(key(brother));
  SECTIONS.forEach((s) => s.metrics.forEach((m) => {
    acc.sums[s.key][m.key] += Number(ratings?.[s.key]?.[m.key]) || 0;
  }));
};

const round = (value) => Math.round(value * 100) / 100;

const finishAverages = (acc) =>
  Object.fromEntries(
    SECTIONS.map((s) => {
      const enough = acc.brothers.size >= MIN_SAMPLE;
      const metrics = Object.fromEntries(
        s.metrics.map((m) => [m.key, enough ? round(acc.sums[s.key][m.key] / acc.rated) : null])
      );
      const avg = enough ? round(Object.values(metrics).reduce((a, b) => a + b, 0) / s.metrics.length) : null;
      return [s.key, { avg, n: acc.rated, metrics }];
    })
  );

const finishRates = (logged) => {
  const n = logged.length;
  if (distinctBrothers(logged) < MIN_SAMPLE) return { late: null, short: null, virtual: null, n };
  const share = (test) => round(logged.filter(test).length / n);
  return {
    late: share((d) => d.onTime === false),
    short: share((d) => d.longEnough === false),
    virtual: share((d) => d.mode === 'virtual'),
    n,
  };
};

const statusOf = ({ excused, met, deadline, isCurrent, now }) => {
  if (excused) return 'excused';
  if (met) return 'met';
  if (deadline < now) return 'behind';
  return isCurrent ? 'open' : 'upcoming';
};

const requiredFor = (week, adjustment) => quotaOf(adjustment?.quota ?? week.quota);

const weekRows = ({ term, weeks, docs, adjustments, now }) => {
  const currentIndex = weeks.findIndex((w) => new Date(w.deadline) >= now);
  let carry = zeroes();
  return weeks.map((week, index) => {
    const mine = docs.filter((d) => key(d.week) === key(week._id) && !isRejected(d));
    const adjustment = adjustments.find((a) => key(a.week) === key(week._id));
    const required = requiredFor(week, adjustment);
    const raw = zeroes();
    const pending = zeroes();
    mine.forEach((d) => {
      if (counts(d)) raw[d.type] += 1;
      else if (isPending(d)) pending[d.type] += 1;
    });
    const carriedIn = Object.fromEntries(TYPES.map((type) => [type, Math.min(carry[type], required[type])]));
    const counted = Object.fromEntries(TYPES.map((type) => [type, raw[type] + carriedIn[type]]));
    carry = term.carryOver
      ? Object.fromEntries(TYPES.map((type) => [type, Math.max(0, raw[type] - (required[type] - carriedIn[type]))]))
      : zeroes();
    const excused = Boolean(adjustment) && isZero(required);
    const met = TYPES.every((type) => counted[type] >= required[type]);
    return {
      id: key(week._id),
      required,
      counted,
      carriedIn,
      pending,
      adjusted: Boolean(adjustment),
      adjustmentNote: adjustment?.note || null,
      needsQuota: !week.quota && !adjustment,
      closed: isClosed(week, now),
      status: statusOf({ excused, met, deadline: new Date(week.deadline), isCurrent: index === currentIndex, now }),
    };
  });
};

const withheldWeeks = ({ weeks, docs, now }) => {
  const open = new Set(weeks.filter((w) => canDecide(w, now)).map((w) => key(w._id)));
  return new Set(docs.filter((d) => isPending(d) && open.has(key(d.week))).map((d) => key(d.week)));
};

const weekScores = ({ weeks, docs, now, withheld }) => {
  const byWeek = new Map(
    weeks.filter((w) => isClosed(w, now) && !withheld.has(key(w._id))).map((w) => [key(w._id), emptySums()])
  );
  docs
    .filter((d) => d.type === 'networking' && counts(d) && d.ratings && byWeek.has(key(d.week)))
    .forEach((d) => addRatings(byWeek.get(key(d.week)), d.ratings, d.brother));
  return new Map([...byWeek].map(([id, acc]) => [id, finishAverages(acc)]));
};

const trendFrom = (weeks, scores) =>
  weeks
    .filter((w) => scores.has(key(w._id)))
    .map((w) => {
      const s = scores.get(key(w._id));
      return { weekId: key(w._id), label: w.label, ...Object.fromEntries(SECTIONS.map((sec) => [sec.key, s[sec.key].avg])) };
    });

const lastScored = (trend) => [...trend].reverse().find((t) => SECTIONS.some((s) => t[s.key] !== null)) || null;

const progressFor = ({ term, weeks, docs, adjustments, now = new Date() }) => {
  const withheld = withheldWeeks({ weeks, docs, now });
  const scores = weekScores({ weeks, docs, now, withheld });
  const trend = trendFrom(weeks, scores);
  return {
    weeks: weekRows({ term, weeks, docs, adjustments, now }).map((row) => ({
      ...row,
      scoresWithheld: row.closed && withheld.has(row.id),
    })),
    scores,
    trend,
    latest: lastScored(trend),
    rates: finishRates(docs.filter((d) => d.brother && !isRejected(d))),
  };
};

const groupBy = (items, field) => {
  const map = new Map();
  items.forEach((item) => {
    const id = key(item[field]);
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(item);
  });
  return map;
};

module.exports = { MIN_SAMPLE, DECIDE_DAYS, canDecide, progressFor, groupBy, quotaOf, emptySums, addRatings, counts, isPending, isRejected, isClosed };
