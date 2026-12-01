"use client";

import { useState } from "react";
import { usersAPI } from "@/lib/api";
import Notice from "@/components/ui/Notice";
import ResumeDropzone from "@/components/profile/ResumeDropzone";
import ResumePreviewCard from "@/components/resume/ResumePreviewCard";

export default function MemberResume({ person, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const name = `${person.firstName} ${person.lastName}`;
  const { resume } = person;

  const run = async (action, message) => {
    setProblem("");
    try {
      await action();
      await onChanged(message);
    } catch (err) {
      setProblem(err.response?.data?.message || "That didn't work. Try again.");
    }
  };

  const upload = async (file) => {
    setBusy(true);
    await run(() => usersAPI.uploadResume(person.id, file), resume ? `Replaced ${name}'s resume.` : `Added ${name}'s resume.`);
    setBusy(false);
  };
  const remove = () => run(() => usersAPI.deleteResume(person.id), `Removed ${name}'s resume.`);

  return (
    <div className="space-y-5 p-6">
      {problem && <Notice tone="error">{problem}</Notice>}
      {!person.registered && (
        <p className="text-sm text-muted">
          {person.firstName} hasn&apos;t signed up yet. Their resume shows up in the resume book now and on their profile once they join.
        </p>
      )}

      {resume ? (
        <ResumePreviewCard
          resume={resume}
          fileName={`${name}.pdf`}
          onReplace={upload}
          onRemove={remove}
          busy={busy}
          removeLabel={`Remove ${person.firstName}'s resume from the resume book?`}
          viewerProps={{ pagesClassName: "max-h-[55vh] overflow-y-auto pr-1", fitHeight: false }}
          className="border border-line"
        />
      ) : (
        <ResumeDropzone onFile={upload} busy={busy} title={`Upload ${person.firstName}'s resume`} busyTitle="Reading resume..." />
      )}
    </div>
  );
}
