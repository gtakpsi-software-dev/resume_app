"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowUpTrayIcon } from "@heroicons/react/24/outline";
import Button from "@/components/ui/Button";
import Spinner from "@/components/ui/Spinner";
import { pdfProblem } from "@/components/profile/ResumeDropzone";

const PdfViewer = dynamic(() => import("./PdfViewer"), { ssr: false, loading: () => <Spinner /> });

const updatedOn = (date) =>
  date ? `Updated ${new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}` : "";

const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes("Files");

function Overlay({ children }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-[inherit] bg-paper/85 text-center backdrop-blur-[2px]">
      {children}
    </div>
  );
}

export default function ResumePreviewCard({
  resume,
  fileName,
  onReplace,
  onRemove,
  busy = false,
  removeLabel = "Remove this resume from the resume book?",
  viewerProps = {},
  className = "",
}) {
  const input = useRef(null);
  const depth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [problem, setProblem] = useState("");

  const pick = (files) => {
    const file = files?.[0];
    if (!file || busy) return;
    const issue = pdfProblem(file);
    setProblem(issue);
    if (!issue) onReplace(file);
  };

  const remove = async () => {
    setRemoving(true);
    try {
      await onRemove();
    } finally {
      setRemoving(false);
      setConfirming(false);
    }
  };

  const dragProps = {
    onDragEnter: (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current += 1;
      setDragging(true);
    },
    onDragOver: (e) => hasFiles(e) && e.preventDefault(),
    onDragLeave: () => {
      depth.current = Math.max(0, depth.current - 1);
      if (!depth.current) setDragging(false);
    },
    onDrop: (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setDragging(false);
      pick(e.dataTransfer.files);
    },
  };

  return (
    <div className={`relative flex flex-col rounded-[30px] bg-paper ${className}`} {...dragProps}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-5 py-3">
        {confirming ? (
          <>
            <span className="mr-auto text-sm text-ink-soft">{removeLabel}</span>
            <Button size="sm" variant="outline" onClick={() => setConfirming(false)} disabled={removing}>Cancel</Button>
            <Button size="sm" variant="danger" onClick={remove} disabled={removing}>{removing ? "Removing..." : "Remove"}</Button>
          </>
        ) : (
          <>
            <span className="mr-auto text-xs text-muted">{updatedOn(resume.updatedAt)}</span>
            <div className="flex items-center gap-1">
              <Button size="sm" variant="outline" onClick={() => input.current?.click()} disabled={busy}>
                <ArrowUpTrayIcon className="h-4 w-4" />
                Replace
              </Button>
              {onRemove && (
                <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/5" onClick={() => setConfirming(true)} disabled={busy}>
                  Remove
                </Button>
              )}
            </div>
          </>
        )}
        <input
          ref={input}
          type="file"
          accept="application/pdf"
          className="sr-only"
          tabIndex={-1}
          aria-label="Replace resume PDF"
          onChange={(e) => {
            pick(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {problem && <p className="px-5 pt-3 text-sm text-danger">{problem}</p>}
      <div className="relative min-h-0 flex-1 p-4">
        <PdfViewer key={`${resume.id}-${resume.updatedAt}`} pdfUrl={`/resumes/${resume.id}/file`} fileName={fileName} {...viewerProps} />
      </div>
      {dragging && !busy && (
        <Overlay>
          <ArrowUpTrayIcon className="h-8 w-8 text-ink" />
          <span className="font-display uppercase tracking-[0.12em] text-ink">Drop to replace</span>
          <span className="text-xs text-muted">PDF, up to 10 MB</span>
        </Overlay>
      )}
      {busy && (
        <Overlay>
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-ink" />
          <span className="font-display uppercase tracking-[0.12em] text-ink">Reading resume...</span>
        </Overlay>
      )}
    </div>
  );
}
