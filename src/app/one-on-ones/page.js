"use client";

import { useEffect, useMemo, useState } from "react";
import { feedbackAPI } from "@/lib/api";
import { errorMessage, formatDeadline } from "@/lib/feedbackFormat";
import ProtectedRoute from "@/components/ProtectedRoute";
import Hero from "@/components/feedback/Hero";
import MySubmission from "@/components/feedback/MySubmission";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

const weekOf = (item) => (item.week && typeof item.week === "object" ? item.week : { id: item.week, label: "This semester" });

const groupByWeek = (items) => {
  const groups = new Map();
  items.forEach((item) => {
    const week = weekOf(item);
    const key = String(week.id);
    if (!groups.has(key)) groups.set(key, { week, items: [] });
    groups.get(key).items.push(item);
  });
  return [...groups.values()].sort((a, b) => new Date(b.week.deadline || 0) - new Date(a.week.deadline || 0));
};

function MyOneOnOnes() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    feedbackAPI
      .mine()
      .then(({ data }) => setItems(data.data?.entries || []))
      .catch((err) => {
        setItems([]);
        setError(errorMessage(err, "Couldn't load your 1:1s."));
      });
  }, []);

  const groups = useMemo(() => groupByWeek(items || []), [items]);

  let body;
  if (!items) body = <Spinner />;
  else if (!items.length && !error) {
    body = <EmptyState title="No 1:1s yet" description="1:1s you log this semester show up here." action={<Button href="/one-on-ones/new">Log a 1:1</Button>} />;
  } else {
    body = groups.map(({ week, items: list }) => (
      <section key={String(week.id)}>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 px-1">
          <h2 className="font-display text-sm uppercase tracking-[0.15em] text-ink">{week.label}</h2>
          {week.deadline && <span className="text-xs text-muted">Due {formatDeadline(week.deadline)}</span>}
        </div>
        <ul className="divide-y divide-line overflow-hidden rounded-[30px] border border-line bg-paper">
          {list.map((item) => (
            <MySubmission key={item.id} item={item} onError={setError} onRemoved={(id) => setItems((current) => current.filter((i) => i.id !== id))} />
          ))}
        </ul>
      </section>
    ));
  }

  return (
    <>
      <Hero
        eyebrow="Pledge 1:1s"
        title="My 1:1s"
        description="Only you can see your feedback. Pledges and pledge eds only see combined averages and summaries."
      >
        <Button variant="inverse" size="sm" href="/one-on-ones/new">Log a 1:1</Button>
      </Hero>
      <div className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-5 py-5 sm:space-y-8 sm:px-8 sm:py-8">
        <Notice tone="error">{error}</Notice>
        {body}
      </div>
    </>
  );
}

export default function MyOneOnOnesPage() {
  return (
    <ProtectedRoute role="brother">
      <MyOneOnOnes />
    </ProtectedRoute>
  );
}
