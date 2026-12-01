import { NOTES_MIN, SECTIONS, emptyRatings } from "@/lib/feedbackRubric";

export const blankForm = () => ({
  type: null,
  onTime: null,
  longEnough: null,
  mode: null,
  ratings: emptyRatings(),
  notes: { email: "", content: "", delivery: "" },
  additional: "",
  resumeReviewed: null,
  coldCall: null,
  emailAppropriate: null,
});

const sectionStep = (section) => ({ key: section.key, label: section.label, section });

export const stepsFor = (type, withPicker) => [
  ...(withPicker ? [{ key: "pledge", label: "Pledge" }] : []),
  { key: "basics", label: "Basics" },
  ...(type === "brotherhood"
    ? [{ key: "brotherhood", label: "Brotherhood" }]
    : [...SECTIONS.map(sectionStep), { key: "wrapup", label: "Wrap-up" }]),
  { key: "review", label: "Review" },
];

const notesOk = (text) => text.trim().length >= NOTES_MIN;
const answered = (value) => value !== null && value !== undefined;

const sectionComplete = (form, section) =>
  section.metrics.every((m) => answered(form.ratings[section.key][m.key])) && notesOk(form.notes[section.key]);

const CHECKS = {
  pledge: (form, pledge) => Boolean(pledge),
  basics: (form) => ["type", "onTime", "longEnough", "mode"].every((key) => answered(form[key])),
  brotherhood: (form) => answered(form.emailAppropriate),
  wrapup: (form) => answered(form.resumeReviewed) && answered(form.coldCall),
  review: () => true,
};

export const stepComplete = (step, form, pledge) =>
  step.section ? sectionComplete(form, step.section) : (CHECKS[step.key] || (() => true))(form, pledge);

export const missingFor = (step) => {
  if (step.section) return `Score all ${step.section.metrics.length} and write at least ${NOTES_MIN} characters of notes.`;
  return {
    pledge: "Pick who you met with.",
    basics: "Answer all four questions.",
    brotherhood: "Answer whether the email was appropriate.",
    wrapup: "Answer both questions.",
  }[step.key];
};

export const toPayload = (form, pledgeId) => {
  const common = {
    pledgeId,
    type: form.type,
    onTime: form.onTime,
    longEnough: form.longEnough,
    mode: form.mode,
    additional: form.additional.trim(),
  };
  if (form.type === "brotherhood") return { ...common, emailAppropriate: form.emailAppropriate };
  return {
    ...common,
    ratings: form.ratings,
    notes: Object.fromEntries(Object.entries(form.notes).map(([key, value]) => [key, value.trim()])),
    resumeReviewed: form.resumeReviewed,
    coldCall: form.coldCall,
  };
};

export const fromSaved = (saved) => {
  const blank = blankForm();
  return {
    ...blank,
    type: saved.type,
    onTime: saved.onTime ?? null,
    longEnough: saved.longEnough ?? null,
    mode: saved.mode ?? null,
    ratings: saved.ratings
      ? Object.fromEntries(SECTIONS.map((s) => [s.key, { ...blank.ratings[s.key], ...saved.ratings[s.key] }]))
      : blank.ratings,
    notes: { ...blank.notes, ...(saved.notes || {}) },
    additional: saved.additional || "",
    resumeReviewed: saved.resumeReviewed ?? null,
    coldCall: saved.coldCall ?? null,
    emailAppropriate: saved.emailAppropriate ?? null,
  };
};

const DRAFT_PREFIX = "oneOnOneDraft:";

export const loadDraft = (pledgeId) => {
  try {
    const raw = window.localStorage.getItem(DRAFT_PREFIX + pledgeId);
    return raw ? { ...blankForm(), ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
};

export const saveDraft = (pledgeId, form) => {
  try {
    window.localStorage.setItem(DRAFT_PREFIX + pledgeId, JSON.stringify(form));
  } catch {}
};

export const clearDraft = (pledgeId) => {
  try {
    window.localStorage.removeItem(DRAFT_PREFIX + pledgeId);
  } catch {}
};
