"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { feedbackAPI } from "@/lib/api";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";
import { BasicsStep, BrotherhoodStep, ReviewStep, SectionStep, WrapupStep } from "./FormSteps";
import PledgePicker from "./PledgePicker";
import { blankForm, clearDraft, fromSaved, loadDraft, missingFor, saveDraft, stepComplete, stepsFor, toPayload } from "./formModel";

const TITLES = {
  pledge: "Who did you meet with?",
  basics: "The basics",
  brotherhood: "Brotherhood 1:1",
  wrapup: "Wrap-up",
  review: "Review and submit",
};

function StepBody({ step, steps, form, set, pledges, pledge, setPledge, goTo, editing }) {
  if (step.key === "pledge") return <PledgePicker pledges={pledges} selectedId={pledge?.id} onSelect={setPledge} />;
  if (step.key === "basics") return <BasicsStep form={form} set={set} lockType={editing} />;
  if (step.section) return <SectionStep section={step.section} form={form} set={set} />;
  if (step.key === "brotherhood") return <BrotherhoodStep form={form} set={set} />;
  if (step.key === "wrapup") return <WrapupStep form={form} set={set} />;
  return <ReviewStep form={form} steps={steps} goTo={goTo} />;
}

function Progress({ steps, index }) {
  return (
    <div>
      <div className="flex gap-1.5" aria-hidden="true">
        {steps.map((s, i) => (
          <span key={s.key} className={`h-1.5 flex-1 rounded-full ${i <= index ? "bg-navy" : "bg-line"}`} />
        ))}
      </div>
      <p className="mt-2 text-xs uppercase tracking-[0.15em] text-muted">
        Step {index + 1} of {steps.length} · {steps[index].label}
      </p>
    </div>
  );
}

export default function OneOnOneForm({ pledges, initialPledgeId, saved, onDone }) {
  const editing = Boolean(saved);
  const preset = pledges.find((p) => p.id === (saved?.pledge?.id || initialPledgeId)) || null;
  const [pledge, setPledgeState] = useState(preset);
  const [form, setForm] = useState(() => (saved ? fromSaved(saved) : (preset && loadDraft(preset.id)) || blankForm()));
  const [index, setIndex] = useState(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const top = useRef(null);
  const [typing, setTyping] = useState(false);
  const withPicker = !preset;

  const steps = useMemo(() => stepsFor(form.type, withPicker), [form.type, withPicker]);
  const step = steps[Math.min(index, steps.length - 1)];
  const complete = stepComplete(step, form, pledge);
  const last = index === steps.length - 1;

  useEffect(() => {
    if (!editing && pledge) saveDraft(pledge.id, form);
  }, [editing, pledge, form]);

  const set = (changes) => setForm((current) => ({ ...current, ...(typeof changes === "function" ? changes(current) : changes) }));

  const goTo = (next) => {
    setError("");
    setIndex(next);
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  const setPledge = (next) => {
    setPledgeState(next);
    if (!editing) setForm(loadDraft(next.id) || blankForm());
    goTo(1);
  };

  const submit = async () => {
    setSubmitting(true);
    setError("");
    try {
      const payload = toPayload(form, pledge.id);
      const { data } = editing ? await feedbackAPI.update(saved.id, payload) : await feedbackAPI.create(payload);
      if (!editing) clearDraft(pledge.id);
      onDone(data.data, pledge);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save this 1:1. Your answers are still here; try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const next = () => (last ? submit() : goTo(index + 1));

  return (
    <div
      ref={top}
      className="scroll-mt-[calc(var(--header-h)+1rem)]"
      onFocus={(e) => setTyping(e.target.matches("textarea, input[type=text], input:not([type])"))}
      onBlur={() => setTyping(false)}
    >
      <div className="mx-auto w-full max-w-2xl px-5 pt-5 sm:px-8 sm:pt-6">
        <Progress steps={steps} index={steps.indexOf(step)} />
        {pledge && step.key !== "pledge" && (
          <div className="mt-5 flex items-center gap-3">
            <Avatar name={pledge.name} photoUrl={pledge.photoUrl} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm uppercase tracking-[0.08em] text-ink">{pledge.name}</p>
              {pledge.pledgeClass && <p className="text-xs text-muted">{pledge.pledgeClass}</p>}
            </div>
            {withPicker && !editing && (
              <button type="button" onClick={() => goTo(0)} className="hit text-sm text-muted underline underline-offset-4 hover:text-ink">
                Change
              </button>
            )}
          </div>
        )}
        <h2 className="mt-5 font-display text-lg uppercase tracking-[0.1em] text-ink sm:mt-6 sm:text-xl">
          {step.section ? `${step.section.label} feedback` : TITLES[step.key]}
        </h2>
        <div className="mt-6 pb-8">
          <StepBody step={step} steps={steps} form={form} set={set} pledges={pledges} pledge={pledge} setPledge={setPledge} goTo={goTo} editing={editing} />
        </div>
      </div>

      <div className={`${typing ? "max-md:static" : ""} sticky bottom-0 z-20 border-t border-line bg-paper/95 backdrop-blur`}>
        <div className="mx-auto w-full max-w-2xl px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-8">
          <Notice tone="error" className="mb-3">{error}</Notice>
          {!complete && <p className="mb-2 text-xs text-muted">{missingFor(step)}</p>}
          <div className="flex gap-3">
            <Button variant="outline" className="min-h-12 flex-1" onClick={() => goTo(index - 1)} disabled={index === 0 || submitting}>
              Back
            </Button>
            <Button className="min-h-12 flex-[2]" onClick={next} disabled={!complete || submitting}>
              {last ? (submitting ? "Saving..." : editing ? "Save changes" : "Submit 1:1") : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
