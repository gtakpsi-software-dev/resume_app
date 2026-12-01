"use client";

import { useEffect, useState } from "react";
import { usersAPI } from "@/lib/api";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import CopyButton from "./CopyButton";

const updatedOn = (date) =>
  date ? `updated ${new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}` : "no resume";

function Group({ title, hint, people, detail }) {
  return (
    <div className="rounded-2xl border border-line">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm text-ink">
            {title} <span className="text-muted">({people.length})</span>
          </p>
          <p className="text-xs text-muted">{hint}</p>
        </div>
        <CopyButton text={people.map((p) => p.email).join(", ")} label="Copy emails" />
      </div>
      {people.length ? (
        <ul className="max-h-56 space-y-1 overflow-y-auto px-4 py-3 text-sm text-ink-soft">
          {people.map((p) => (
            <li key={p.id}>
              {p.name} <span className="text-muted">· {p.email}{detail ? ` · ${detail(p)}` : ""}{!p.registered ? " · not signed up" : ""}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-3 text-sm text-success">Everyone&apos;s done.</p>
      )}
    </div>
  );
}

export default function SemesterCheck() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    usersAPI
      .semesterCheck()
      .then(({ data: res }) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load this. Try again."));
  }, []);

  if (error) return <div className="p-6"><Notice tone="error">{error}</Notice></div>;
  if (!data) return <Spinner />;

  return (
    <div className="space-y-4 p-6">
      <p className="text-sm text-ink-soft">
        {data.term}. Pledges only see brothers who opted in to 1:1s this semester, so ping anyone missing. Copy the emails into one message.
      </p>
      <Group title="Not open to 1:1s" hint="They turn it on from their profile." people={data.notOpen} />
      <Group title="Resume not updated this semester" hint="They upload or replace it from their profile." people={data.staleResume} detail={(p) => updatedOn(p.resumeUpdatedAt)} />
    </div>
  );
}
