import { TYPES } from "@/lib/feedbackRubric";

export const STATUS = {
  met: { label: "Met", className: "bg-success/10 text-success" },
  behind: { label: "Behind", className: "bg-danger/10 text-danger" },
  open: { label: "In progress", className: "bg-mist text-ink-soft" },
  excused: { label: "Excused", className: "border border-line text-muted" },
  upcoming: { label: "Upcoming", className: "border border-line text-muted" },
};

export const statusOf = (key) => STATUS[key] || { label: key || "—", className: "border border-line text-muted" };

const num = (value) => (typeof value === "number" ? value : 0);

export const perType = (value, type) => (value && typeof value === "object" ? num(value[type]) : 0);

export const totalOf = (value) => (value && typeof value === "object" ? TYPES.reduce((sum, t) => sum + num(value[t.key]), 0) : num(value));

export const typeRows = (week) =>
  TYPES.map((t) => ({
    key: t.key,
    label: t.label,
    required: perType(week.required, t.key),
    counted: perType(week.counted, t.key),
    carryIn: perType(week.carriedIn || week.carryIn, t.key),
    pending: perType(week.pending, t.key),
  })).filter((row) => row.required > 0 || row.counted > 0 || row.pending > 0);

export const metricAvg = (value) => (value && typeof value === "object" ? value.avg : value);

export const currentWeek = (weeks = [], currentId = null) =>
  weeks.find((w) => currentId && String(w.id) === String(currentId)) ||
  weeks.find((w) => w.status === "open") ||
  [...weeks].reverse().find((w) => new Date(w.deadline) < new Date()) ||
  weeks[0] ||
  null;
