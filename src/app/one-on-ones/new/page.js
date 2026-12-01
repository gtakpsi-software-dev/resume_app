"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { feedbackAPI } from "@/lib/api";
import { errorMessage, formatDeadline } from "@/lib/feedbackFormat";
import ProtectedRoute from "@/components/ProtectedRoute";
import Hero from "@/components/feedback/Hero";
import OneOnOneForm from "@/components/feedback/OneOnOneForm";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

function Done({ result, pledge, weekLabel, onAnother }) {
  const virtual = result?.mode === "virtual";
  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-12 sm:px-8">
      <div className="rounded-[30px] border border-line bg-paper px-6 py-10 text-center">
        <p className="font-display text-xl uppercase tracking-[0.1em] text-ink">1:1 logged</p>
        <p className="mx-auto mt-3 max-w-md text-ink-soft">
          Your feedback for {pledge.name} {weekLabel ? `counts toward ${weekLabel}` : "is saved"}.
          {virtual && " Because it was virtual, it counts once a pledge ed approves it."} You can edit it until that week&apos;s deadline.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button variant="outline" onClick={onAnother}>Log another</Button>
          <Button href="/one-on-ones">My 1:1s</Button>
        </div>
      </div>
    </div>
  );
}

function NewOneOnOne() {
  const params = useSearchParams();
  const [state, setState] = useState({ loading: true, pledges: [], week: null, error: "" });
  const [done, setDone] = useState(null);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([feedbackAPI.pledges(), feedbackAPI.currentWeek()])
      .then(([pledges, week]) => active && setState({ loading: false, pledges: pledges.data.data || [], week: week.data.data, error: "" }))
      .catch((err) => active && setState({ loading: false, pledges: [], week: null, error: errorMessage(err, "Couldn't load the form. Try again.") }));
    return () => {
      active = false;
    };
  }, []);

  const { loading, pledges, week, error } = state;
  const description = week ? `Counts toward ${week.label} · due ${formatDeadline(week.deadline)}` : "Fill this out with the pledge right after the 1:1.";

  let body;
  if (loading) body = <Spinner />;
  else if (error) body = <div className="mx-auto max-w-2xl px-5 py-8 sm:px-8"><Notice tone="error">{error}</Notice></div>;
  else if (!week) {
    body = (
      <div className="mx-auto max-w-2xl px-5 py-8 sm:px-8">
        <EmptyState title="No 1:1 week is open" description="Pledge eds haven't set up the current week yet. Ask them to add it on the Pledge ed page." />
      </div>
    );
  } else if (done) {
    body = <Done result={done.result} pledge={done.pledge} weekLabel={done.result?.week?.label || week.label} onAnother={() => { setDone(null); setFormKey((k) => k + 1); }} />;
  } else {
    body = (
      <OneOnOneForm
        key={formKey}
        pledges={pledges}
        initialPledgeId={formKey === 0 ? params.get("pledge") : null}
        onDone={(result, pledge) => setDone({ result, pledge })}
      />
    );
  }

  return (
    <>
      <Hero eyebrow="Pledge 1:1s" title="Log a 1:1" description={description} width="max-w-2xl" />
      <div className="flex-1">{body}</div>
    </>
  );
}

export default function NewOneOnOnePage() {
  return (
    <ProtectedRoute role="brother">
      <Suspense fallback={<Spinner />}>
        <NewOneOnOne />
      </Suspense>
    </ProtectedRoute>
  );
}
