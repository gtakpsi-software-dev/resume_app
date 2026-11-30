"use client";

import { useState } from "react";
import { feedbackAPI } from "@/lib/api";
import { typeLabel } from "@/lib/feedbackRubric";
import { errorMessage, formatDay } from "@/lib/feedbackFormat";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";

const VIRTUAL = { pending: "Virtual · awaiting approval", approved: "Virtual · approved", rejected: "Virtual · not approved" };

export const pledgeOf = (item) => (item.pledge && typeof item.pledge === "object" ? item.pledge : { id: item.pledge, name: item.pledgeName || "Pledge" });

export default function MySubmission({ item, onRemoved, onError }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const pledge = pledgeOf(item);
  const status = item.mode === "virtual" ? VIRTUAL[item.virtualStatus] || "Virtual" : "In person";

  const remove = async () => {
    setBusy(true);
    try {
      await feedbackAPI.remove(item.id);
      onRemoved(item.id);
    } catch (err) {
      onError(errorMessage(err, "Couldn't delete that 1:1."));
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
      <Avatar name={pledge.name} photoUrl={pledge.photoUrl} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-ink">{pledge.name}</p>
        <p className="text-xs text-muted">
          {typeLabel(item.type)} · {status} · {formatDay(item.createdAt)}
        </p>
      </div>
      {item.editable ? (
        confirming ? (
          <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
            <span className="mr-auto text-xs text-ink-soft sm:mr-0">Delete this 1:1?</span>
            <Button size="sm" variant="outline" onClick={() => setConfirming(false)} disabled={busy}>Keep</Button>
            <Button size="sm" variant="danger" onClick={remove} disabled={busy}>{busy ? "Deleting..." : "Delete"}</Button>
          </div>
        ) : (
          <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
            <Button size="sm" variant="outline" href={`/one-on-ones/${item.id}`}>Edit</Button>
            <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/5" onClick={() => setConfirming(true)}>Delete</Button>
          </div>
        )
      ) : (
        <span className="w-full text-right text-xs text-muted sm:w-auto">Locked after the deadline</span>
      )}
    </li>
  );
}
