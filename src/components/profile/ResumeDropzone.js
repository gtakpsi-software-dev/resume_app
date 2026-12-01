"use client";

import { useState } from "react";
import { DocumentArrowUpIcon } from "@heroicons/react/24/outline";

const MAX_MB = 10;

export const pdfProblem = (file) => {
  if (file.type !== "application/pdf") return "That file isn't a PDF.";
  if (file.size > MAX_MB * 1024 * 1024) return `PDFs can be up to ${MAX_MB} MB.`;
  return "";
};

export default function ResumeDropzone({ onFile, busy, title, busyTitle = "Reading your resume...", compact = false }) {
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState("");

  const pick = (files) => {
    const file = files?.[0];
    if (!file) return;
    const issue = pdfProblem(file);
    setProblem(issue);
    if (!issue) onFile(file);
  };

  return (
    <div>
      <label
        htmlFor="resumeFile"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center rounded-[30px] border-2 border-dashed text-center transition-colors ${
          compact ? "px-5 py-6" : "px-6 py-14"
        } ${dragging ? "border-navy bg-mist" : "border-line hover:border-navy-soft"} ${busy ? "pointer-events-none opacity-50" : ""}`}
      >
        <DocumentArrowUpIcon className={compact ? "h-7 w-7 text-muted" : "h-10 w-10 text-muted"} />
        <span className="mt-3 font-display uppercase tracking-[0.12em]">{busy ? busyTitle : title}</span>
        <span className="mt-1 text-sm text-muted">Drop a PDF here or click to choose one. Up to {MAX_MB} MB.</span>
        <input
          id="resumeFile"
          type="file"
          accept="application/pdf"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            pick(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {problem && <p className="mt-2 text-sm text-danger">{problem}</p>}
    </div>
  );
}
