const { TYPES, SECTIONS } = require('./feedbackRubric');

const MIN_SAMPLE = 3;

const zeroes = () => Object.fromEntries(TYPES.map((type) => [type, 0]));
const quotaOf = (quota) => Object.fromEntries(TYPES.map((type) => [type, Math.max(0, Number(quota?.[type]) || 0)]));
const isZero = (quota) => TYPES.every((type) => !quota[type]);
const key = (id) => String(id);

const counts = (doc) => doc.mode !== 'virtual' || doc.virtualStatus === 'approved';
const isPending = (doc) => doc.mode === 'virtual' && doc.virtualStatus === 'pending';
const isRejected = (doc) => doc.virtualStatus === 'rejected';

const emptySums = () => ({
  rated: 0,
  sums: Object.fromEntries(SECTIONS.map((s) => [s.key, Object.fromEntries(s.metrics.map((m) => [m.key, 0]))])),
});

const addRatings = (acc, ratings) => {
  acc.rated += 1;
  SECTIONS.forEach((s) => s.metrics.forEach((m) => {
    acc.sums[s.key][m.key] += Number(ratings?.[s.key]?.[m.key]) || 0;
  }));
};

const addAggregate = (acc, aggregate) => {
  acc.rated += aggregate.rated || 0;
  SECTIONS.forEach((s) => s.metrics.forEach((m) => {
    acc.sums[s.key][m.key] += Number(aggregate.sums?.[s.key]?.[m.key]) || 0;
  }));
};

const round = (value) => Math.round(value * 100) / 100;

const finishAverages = (acc) =>
  Object.fromEntries(
    SECTIONS.map((s) => {
      const enough = acc.rated >= MIN_SAMPLE;
      const metrics = Object.fromEntries(
        s.metrics.map((m) => [m.key, enough ? round(acc.sums[s.key][m.key] / acc.rated) : null])
      );
      const avg = enough ? round(Object.values(metrics).reduce((a, b) => a + b, 0) / s.metrics.length) : null;
      return [s.key, { avg, n: acc.rated, metrics }];
    })
  );

const finishRates = (logged) => {
  const n = logged.length;
  if (n < MIN_SAMPLE) return { late: null, short: null, virtual: null, n };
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

const weekRows = ({ term, weeks, docs, adjustments, now }) => {
  const currentIndex = weeks.findIndex((w) => new Date(w.deadline) >= now);
  let carry = zeroes();
  return weeks.map((week, index) => {
    const mine = docs.filter((d) => key(d.week) === key(week._id) && !isRejected(d));
    const adjustment = adjustments.find((a) => key(a.week) === key(week._id));
    const required = quotaOf(adjustment?.quota ?? week.quota ?? term.defaultQuota);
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
      status: statusOf({ excused, met, deadline: new Date(week.deadline), isCurrent: index === currentIndex, now }),
    };
  });
};

const averagesFor = ({ weeks, docs, aggregates }) => {
  const semester = emptySums();
  const byWeek = new Map(weeks.map((w) => [key(w._id), emptySums()]));
  docs
    .filter((d) => d.type === 'networking' && counts(d) && !d.purgedAt && d.ratings)
    .forEach((d) => {
      addRatings(semester, d.ratings);
      if (byWeek.has(key(d.week))) addRatings(byWeek.get(key(d.week)), d.ratings);
    });
  aggregates.forEach((a) => {
    addAggregate(semester, a);
    if (byWeek.has(key(a.week))) addAggregate(byWeek.get(key(a.week)), a);
  });
  return {
    semester: finishAverages(semester),
    weeks: Object.fromEntries([...byWeek].map(([id, acc]) => [id, finishAverages(acc)])),
  };
};

const progressFor = ({ term, weeks, docs, adjustments, aggregates, now = new Date() }) => ({
  weeks: weekRows({ term, weeks, docs, adjustments, now }),
  averages: averagesFor({ weeks, docs, aggregates }),
  rates: finishRates(docs.filter((d) => d.brother && !isRejected(d))),
});

const groupBy = (items, field) => {
  const map = new Map();
  items.forEach((item) => {
    const id = key(item[field]);
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(item);
  });
  return map;
};

module.exports = { MIN_SAMPLE, progressFor, groupBy, quotaOf, emptySums, addRatings, counts, isPending };
