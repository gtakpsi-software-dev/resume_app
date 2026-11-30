"use client";

import { useEffect, useState } from "react";
import { alumniAPI } from "@/lib/api";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

export const FIELD_LABELS = {
  firstName: "First name",
  lastName: "Last name",
  status: "Status",
  industry: "Industry",
  company: "Company",
  position: "Position",
  email: "Email",
  phone: "Phone",
  linkedin: "LinkedIn",
  graduation: "Graduation",
  major: "Major",
  pledgeClass: "Pledge class",
  chapterRoles: "In the chapter",
  city: "City",
  region: "State",
};

const ACTIONS = { created: "Added", updated: "Edited", archived: "Archived", restored: "Restored", verified: "Checked on LinkedIn", graduated: "Graduated" };

const SOURCES = { form: " from an update form", verify: " while checking LinkedIn", graduate: " when they graduated" };

const actor = (entry) => `${entry.byName || "someone"}${(!["verified", "graduated"].includes(entry.action) && SOURCES[entry.source]) || ""}`;

export const formatValue = (value) => {
  if (value === null || value === undefined || value === "") return "empty";
  if (["active", "retired", "deceased"].includes(value)) return value[0].toUpperCase() + value.slice(1);
  if (typeof value === "object") return [value.term, value.year].filter(Boolean).join(" ") || "empty";
  return String(value);
};

const when = (date) =>
  new Date(date).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function AlumniHistory({ alumId }) {
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    alumniAPI
      .history(alumId)
      .then(({ data }) => active && setEntries(data.data))
      .catch((err) => active && setError(err.response?.data?.message || "Couldn't load history."));
    return () => {
      active = false;
    };
  }, [alumId]);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!entries) return <Spinner />;
  if (!entries.length) {
    return <p className="py-10 text-center text-sm text-muted">No edits yet. This record is as it came from the spreadsheet.</p>;
  }

  return (
    <ol className="space-y-5">
      {entries.map((entry) => (
        <li key={entry.id} className="border-l-2 border-line pl-4">
          <p className="text-sm text-ink">
            {ACTIONS[entry.action]} by {actor(entry)}
            <span className="text-muted"> · {when(entry.createdAt)}</span>
          </p>
          {entry.changes?.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm text-ink-soft">
              {entry.changes.map((change) => (
                <li key={change.field} className="break-words">
                  <span className="text-muted">{FIELD_LABELS[change.field] || change.field}:</span>{" "}
                  {entry.action === "updated" && <><span className="line-through decoration-muted/60">{formatValue(change.from)}</span> → </>}
                  {formatValue(change.to)}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
