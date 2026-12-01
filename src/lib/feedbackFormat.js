export const formatDeadline = (date) =>
  date
    ? new Date(date).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export const toDate = (value) => {
  if (!value) return null;
  if (typeof value === "string" && DATE_ONLY.test(value)) {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(value);
};

export const formatDay = (date) =>
  date ? toDate(date).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";

export const formatScore = (value) => (typeof value === "number" ? value.toFixed(1) : "—");

export const percent = (value) => (typeof value === "number" ? `${Math.round(value * 100)}%` : "—");

export const errorMessage = (err, fallback) => err?.response?.data?.message || fallback;
