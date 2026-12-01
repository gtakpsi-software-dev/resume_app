"use client";

import { useEffect, useState } from "react";
import { feedbackAPI } from "@/lib/api";
import { typeLabel } from "@/lib/feedbackRubric";
import { errorMessage, formatDay } from "@/lib/feedbackFormat";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

export default function ApprovalsTab({ onChanged }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    feedbackAPI
      .virtual()
      .then(({ data }) => setItems(data.data || []))
      .catch((err) => {
        setItems([]);
        setError(errorMessage(err, "Couldn't load virtual 1:1s."));
      });
  }, []);

  const decide = async (item, approve) => {
    setBusyId(item.id);
    setError("");
    try {
      await feedbackAPI.decideVirtual(item.id, approve);
      setItems((current) => current.filter((i) => i.id !== item.id));
      onChanged(approve ? `Approved ${item.pledge?.name}'s virtual 1:1.` : `Didn't approve ${item.pledge?.name}'s virtual 1:1.`);
    } catch (err) {
      setError(errorMessage(err, "Couldn't save that decision."));
    } finally {
      setBusyId(null);
    }
  };

  if (!items) return <Spinner />;
  return (
    <div className="space-y-4">
      <p className="px-1 text-sm text-muted">Virtual 1:1s only count once approved. You only see who met and when, never the feedback.</p>
      <Notice tone="error">{error}</Notice>
      {items.length === 0 ? (
        <EmptyState title="Nothing to approve" description="Virtual 1:1s that brothers log show up here." />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[30px] border border-line bg-paper">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 text-sm">
              <div className="min-w-0 flex-1">
                <p className="text-ink">
                  {item.pledge?.name} <span className="text-muted">with</span> {item.brother?.name}
                </p>
                <p className="text-xs text-muted">
                  {typeLabel(item.type)} · logged {formatDay(item.createdAt)}
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => decide(item, false)} disabled={busyId === item.id}>Don&apos;t count</Button>
                <Button size="sm" onClick={() => decide(item, true)} disabled={busyId === item.id}>Approve</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
