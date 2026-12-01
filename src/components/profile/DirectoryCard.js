"use client";

import { useEffect, useState } from "react";
import { profileAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { FIELD_LABELS, detailText } from "@/lib/directoryFields";
import { pledgeClassLabel } from "@/lib/pledgeClass";
import CorrectionForm from "./CorrectionForm";

const SECTIONS = [
  { title: "Chapter", keys: ["status", "tier", "pledgeClass", "directorships", "house", "family"] },
  { title: "School", keys: ["major", "standing", "graduation", "gtEmail", "gtUsername"] },
  { title: "Contact", keys: ["phone", "linkedin", "hometown"] },
  { title: "Only you and admins see these", keys: ["dietary", "gender", "birthday", "venmo", "zelle"] },
];

const STATUS_TEXT = {
  pending: { label: "Waiting", className: "bg-mist text-muted border border-line" },
  approved: { label: "Fixed", className: "border border-transparent bg-success/10 text-success" },
  rejected: { label: "Not changed", className: "border border-transparent bg-danger/10 text-danger" },
};

const accountValue = (user, key) => {
  if (key === "firstName" || key === "lastName") return user[key];
  if (key === "pledgeClass") return user.pledgeClass ? `${user.pledgeClass.term} ${user.pledgeClass.year}` : "";
  if (key === "graduation") return user.graduation ? `${user.graduation.term} ${user.graduation.year}` : "";
  if (key === "standing") return user.standing || "";
  return detailText(key, user.directory?.[key]);
};

const shownValue = (user, key) => (key === "pledgeClass" ? pledgeClassLabel(user.pledgeClass) || "" : accountValue(user, key));

function Corrections({ items }) {
  if (!items.length) return null;
  return (
    <div className="border-t border-line pt-5">
      <p className="mb-3 font-display text-xs uppercase tracking-[0.2em] text-muted">Your corrections</p>
      <ul className="space-y-3 text-sm">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-start justify-between gap-2">
            <span className="min-w-0 text-ink-soft">
              <span className="text-ink">{item.label}</span>
              {item.proposed && <> → {item.applied || item.proposed}</>}
              {item.reason && <span className="block text-xs text-muted">{item.reason}</span>}
            </span>
            <span className={`shrink-0 rounded-full px-3 py-0.5 text-xs ${STATUS_TEXT[item.status].className}`}>
              {STATUS_TEXT[item.status].label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function DirectoryCard({ user, onNotice }) {
  const [corrections, setCorrections] = useState([]);
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    profileAPI
      .corrections()
      .then(({ data }) => setCorrections(data.data || []))
      .catch(() => setCorrections([]));
  }, []);

  const sent = (correction) => {
    setReporting(false);
    setCorrections((current) => [correction, ...current]);
    onNotice({ tone: "success", text: "Sent. An admin will check it soon." });
  };

  return (
    <div className="space-y-5 rounded-[30px] bg-paper p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display uppercase tracking-[0.08em]">Directory info</h2>
        <Button size="sm" variant="outline" onClick={() => setReporting(true)}>Report a correction</Button>
      </div>
      <p className="text-xs text-muted">From the chapter directory. If something&apos;s wrong, report it and an admin will fix it.</p>

      {SECTIONS.map(({ title, keys }) => {
        const rows = keys.filter((key) => shownValue(user, key));
        if (!rows.length) return null;
        return (
          <div key={title}>
            <p className="mb-2 font-display text-xs uppercase tracking-[0.2em] text-muted">{title}</p>
            <dl className="space-y-1.5 text-sm">
              {rows.map((key) => (
                <div key={key} className="flex gap-3">
                  <dt className="w-28 shrink-0 text-muted">{FIELD_LABELS[key]}</dt>
                  <dd className="min-w-0 break-words text-ink">{shownValue(user, key)}</dd>
                </div>
              ))}
            </dl>
          </div>
        );
      })}
      {user.directory?.gtid && <p className="text-sm text-muted">GTID on file</p>}

      <Corrections items={corrections} />

      <Modal open={reporting} onClose={() => setReporting(false)} title="Report a correction">
        <CorrectionForm currentOf={(key) => accountValue(user, key)} onDone={sent} onCancel={() => setReporting(false)} />
      </Modal>
    </div>
  );
}
