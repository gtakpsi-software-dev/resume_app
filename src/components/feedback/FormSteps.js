"use client";

import { SCORE_LABELS, TYPES } from "@/lib/feedbackRubric";
import ChoiceGroup from "./ChoiceGroup";
import NotesField from "./NotesField";
import RatingField from "./RatingField";

const YES_NO = [
  { value: true, label: "Yes" },
  { value: false, label: "No" },
];

const MODES = [
  { value: "in_person", label: "In person" },
  { value: "virtual", label: "Virtual" },
];

const FORM_TYPES = TYPES.filter((t) => t.key !== "alumni").map((t) => ({ value: t.key, label: t.label }));

function Question({ id, label, help, children }) {
  return (
    <div className="space-y-3">
      <div>
        <p id={id} className="font-display text-sm uppercase tracking-[0.1em] text-ink">
          {label}
        </p>
        {help && <p className="mt-1 text-sm text-muted">{help}</p>}
      </div>
      {children}
    </div>
  );
}

export function BasicsStep({ form, set, lockType }) {
  return (
    <div className="space-y-8">
      <Question id="q-type" label="Type of 1:1" help={lockType ? "To change the type, delete this 1:1 and log it again." : undefined}>
        {lockType ? (
          <p className="rounded-2xl bg-mist px-4 py-3 text-sm text-ink">{FORM_TYPES.find((t) => t.value === form.type)?.label}</p>
        ) : (
          <ChoiceGroup labelId="q-type" options={FORM_TYPES} value={form.type} onChange={(v) => set({ type: v })} />
        )}
      </Question>
      <Question id="q-ontime" label="Was the pledge on time?">
        <ChoiceGroup labelId="q-ontime" options={YES_NO} value={form.onTime} onChange={(v) => set({ onTime: v })} />
      </Question>
      <Question id="q-long" label="Was it at least 25–30 minutes?">
        <ChoiceGroup labelId="q-long" options={YES_NO} value={form.longEnough} onChange={(v) => set({ longEnough: v })} />
      </Question>
      <Question
        id="q-mode"
        label="In person or virtual?"
        help="In person is strongly preferred. Virtual 1:1s only count once a pledge ed approves them."
      >
        <ChoiceGroup labelId="q-mode" options={MODES} value={form.mode} onChange={(v) => set({ mode: v })} />
      </Question>
    </div>
  );
}

export function SectionStep({ section, form, set }) {
  const setRating = (metric) => (score) =>
    set((current) => ({ ratings: { ...current.ratings, [section.key]: { ...current.ratings[section.key], [metric]: score } } }));
  return (
    <div className="space-y-8">
      {section.metrics.map((metric) => (
        <RatingField
          key={metric.key}
          id={`r-${section.key}-${metric.key}`}
          metric={metric}
          value={form.ratings[section.key][metric.key]}
          onChange={setRating(metric.key)}
        />
      ))}
      <NotesField
        id={`n-${section.key}`}
        label={`${section.label} notes`}
        placeholder="Explain the scores and what to work on. Keep it about the pledge's performance."
        value={form.notes[section.key]}
        onChange={(text) => set((current) => ({ notes: { ...current.notes, [section.key]: text } }))}
      />
    </div>
  );
}

export function BrotherhoodStep({ form, set }) {
  return (
    <div className="space-y-8">
      <Question id="q-appropriate" label="Was the pledge's email appropriate for a brotherhood 1:1?">
        <ChoiceGroup labelId="q-appropriate" options={YES_NO.map((o) => ({ ...o, value: o.value ? "yes" : "no" }))} value={form.emailAppropriate} onChange={(v) => set({ emailAppropriate: v })} />
      </Question>
      <NotesField id="n-additional" label="Notes" required={false} value={form.additional} onChange={(text) => set({ additional: text })} />
    </div>
  );
}

export function WrapupStep({ form, set }) {
  return (
    <div className="space-y-8">
      <Question id="q-resume" label="Did you review their resume?">
        <ChoiceGroup labelId="q-resume" options={YES_NO} value={form.resumeReviewed} onChange={(v) => set({ resumeReviewed: v })} />
      </Question>
      <Question id="q-cold" label="Did you ask a cold call question?">
        <ChoiceGroup labelId="q-cold" options={YES_NO} value={form.coldCall} onChange={(v) => set({ coldCall: v })} />
      </Question>
      <NotesField
        id="n-additional"
        label="Anything else"
        required={false}
        value={form.additional}
        onChange={(text) => set({ additional: text })}
      />
    </div>
  );
}

const yesNo = (value) => (value === true || value === "yes" ? "Yes" : value === false || value === "no" ? "No" : "—");

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2 text-sm">
      <span className="text-ink-soft">{label}</span>
      <span className="text-right text-ink">{value}</span>
    </div>
  );
}

function ReviewBlock({ title, onEdit, children }) {
  return (
    <section className="rounded-[24px] border border-line bg-paper px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-sm uppercase tracking-[0.12em] text-ink">{title}</h3>
        <button type="button" onClick={onEdit} className="hit text-xs text-muted underline underline-offset-4 hover:text-ink">
          Edit
        </button>
      </div>
      <div className="mt-2 divide-y divide-line">{children}</div>
    </section>
  );
}

export function ReviewStep({ form, steps, goTo }) {
  const indexOf = (key) => steps.findIndex((s) => s.key === key);
  return (
    <div className="space-y-4">
      <ReviewBlock title="Basics" onEdit={() => goTo(indexOf("basics"))}>
        <Row label="Type" value={TYPES.find((t) => t.key === form.type)?.label || "—"} />
        <Row label="On time" value={yesNo(form.onTime)} />
        <Row label="25–30 minutes" value={yesNo(form.longEnough)} />
        <Row label="Format" value={form.mode === "virtual" ? "Virtual (needs approval)" : "In person"} />
      </ReviewBlock>
      {steps
        .filter((s) => s.section)
        .map(({ section }) => (
          <ReviewBlock key={section.key} title={section.label} onEdit={() => goTo(indexOf(section.key))}>
            {section.metrics.map((m) => {
              const score = form.ratings[section.key][m.key];
              return <Row key={m.key} label={m.label} value={score ? `${score} · ${SCORE_LABELS[score]}` : "—"} />;
            })}
            <p className="py-2 text-sm text-ink-soft whitespace-pre-line">{form.notes[section.key].trim()}</p>
          </ReviewBlock>
        ))}
      {form.type === "brotherhood" ? (
        <ReviewBlock title="Brotherhood" onEdit={() => goTo(indexOf("brotherhood"))}>
          <Row label="Email appropriate" value={yesNo(form.emailAppropriate)} />
          {form.additional.trim() && <p className="py-2 text-sm text-ink-soft whitespace-pre-line">{form.additional.trim()}</p>}
        </ReviewBlock>
      ) : (
        <ReviewBlock title="Wrap-up" onEdit={() => goTo(indexOf("wrapup"))}>
          <Row label="Resume reviewed" value={yesNo(form.resumeReviewed)} />
          <Row label="Cold call question" value={yesNo(form.coldCall)} />
          {form.additional.trim() && <p className="py-2 text-sm text-ink-soft whitespace-pre-line">{form.additional.trim()}</p>}
        </ReviewBlock>
      )}
    </div>
  );
}
