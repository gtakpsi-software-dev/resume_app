"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ArrowRightIcon, BriefcaseIcon, EnvelopeIcon, LinkIcon, PhoneIcon } from "@heroicons/react/24/outline";
import { CheckIcon } from "@heroicons/react/24/solid";
import { useAuth } from "@/lib/AuthContext";
import { resumeAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import Avatar from "@/components/ui/Avatar";
import Tag from "@/components/ui/Tag";
import { StarButton, StarCorner } from "@/components/ui/StarToggle";
import ResumeOwner from "./ResumeOwner";

const PdfViewer = dynamic(() => import("./PdfViewer"), { ssr: false, loading: () => <Spinner /> });

const MET_SURFACE =
  "border-[color-mix(in_srgb,var(--color-success)_28%,var(--color-line))] bg-[color-mix(in_srgb,var(--color-success)_6%,var(--color-paper))]";

const known = (value) => value && value !== "Unspecified";
const safeUrl = (url) => (/^https?:\/\//i.test(url || "") ? url : "");

const PC_BADGE = "inline-flex h-6 items-center rounded-full border border-gold bg-paper px-2.5 pt-px text-xs font-semibold leading-none text-gold-deep";

export default function ResumeCard({ resume, onDelete, logOneOnOne, met = false, star = null }) {
  const { isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const { id, name, major, graduationYear, pledgeClass, standing, signedPdfUrl, photoUrl, email, phone, linkedin, companies = [], keywords = [], reasons = [] } = resume;
  const details = [known(major) && major, known(graduationYear) && `Class of ${graduationYear}`].filter(Boolean);
  const shownCompanies = companies.slice(0, 2);
  const linkedinUrl = safeUrl(linkedin);
  const footerAction = Boolean(logOneOnOne);
  const footerRow = logOneOnOne ? "min-h-[3.375rem] items-center" : "items-end";

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await resumeAPI.delete(id);
      setConfirming(false);
      setOpen(false);
      onDelete?.(id);
    } catch (error) {
      setDeleteError(error.response?.data?.message || "Could not delete this resume. Try again.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="group relative h-full">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`flex h-full w-full min-w-0 flex-col break-words rounded-[30px] border p-6 text-left transition group-hover:-translate-y-0.5 group-hover:border-gold group-hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright ${met ? MET_SURFACE : "border-line bg-paper"}`}
        >
          <div className="flex w-full items-start gap-4">
            <span className="relative shrink-0">
              <Avatar name={name} photoUrl={photoUrl} />
              {met && (
                <span
                  role="img"
                  aria-label="You've had a 1:1 with them"
                  title="You've had a 1:1 with them"
                  className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-success text-paper ring-2 ring-paper"
                >
                  <CheckIcon className="h-3 w-3" aria-hidden="true" />
                </span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-base uppercase tracking-[0.08em] text-ink">{name}</h3>
              {details.length > 0 && <p className="mt-0.5 text-sm text-muted">{details.join(" · ")}</p>}
            </div>
            {star && <span className="-mr-2 w-5 shrink-0" aria-hidden="true" />}
            {(pledgeClass || standing) && (
              <div className="flex shrink-0 flex-col items-end gap-1">
                {pledgeClass && (
                  <span className={PC_BADGE} title="Pledge class">
                    {pledgeClass}
                  </span>
                )}
                {standing && <span className="text-xs text-muted">{standing}</span>}
              </div>
            )}
          </div>

          {shownCompanies.length > 0 && (
            <p className="mt-5 flex items-center gap-2 text-sm text-ink-soft">
              <BriefcaseIcon className="h-4 w-4 shrink-0 text-muted" />
              <span className="truncate">
                {shownCompanies.join(" · ")}
                {companies.length > 2 && <span className="text-muted"> +{companies.length - 2}</span>}
              </span>
            </p>
          )}

          {footerAction && reasons.length > 0 && <p className="mt-4 truncate text-xs text-muted">{reasons.join(" · ")}</p>}
          <div className={`mt-auto flex w-full justify-between gap-3 pt-5 ${footerRow}`}>
            <p className="truncate text-xs text-muted">{footerAction ? "" : reasons.join(" · ")}</p>
            <span className="flex shrink-0 items-center gap-1 font-display text-xs uppercase tracking-[0.15em] text-navy opacity-60 transition group-hover:text-gold-deep group-hover:opacity-100">
              View
              <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </button>
        {logOneOnOne && (
          <Button href={logOneOnOne} size="sm" variant="outline" className="absolute bottom-6 left-6">
            Log 1:1
          </Button>
        )}
        {star && (
          <div className="pointer-events-none absolute right-[25px] top-[25px] flex items-start">
            <StarCorner star={star} name={name} inline className="-my-2.5 -mr-1" />
            {pledgeClass ? (
              <span className={`invisible ${PC_BADGE}`} aria-hidden="true">
                {pledgeClass}
              </span>
            ) : (
              standing && (
                <span className="invisible text-xs" aria-hidden="true">
                  {standing}
                </span>
              )
            )}
          </div>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={name} size="document">
        <div className="grid gap-6 p-6 lg:grid-cols-[260px_1fr]">
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <Avatar name={name} photoUrl={photoUrl} size="lg" />
              <div className="min-w-0 text-ink-soft">
                {(pledgeClass || standing) && (
                  <p className="text-xs uppercase tracking-[0.15em] text-muted">
                    {[pledgeClass && `PC ${pledgeClass}`, standing].filter(Boolean).join(" · ")}
                  </p>
                )}
                {details.length > 0 && <p>{details.join(" · ")}</p>}
                {star && (
                  <div className="-ml-3 mt-1">
                    <StarButton star={star} name={name} />
                  </div>
                )}
              </div>
            </div>

            {(email || phone || linkedinUrl) && (
              <div className="space-y-2 text-sm">
                {email && (
                  <a href={`mailto:${email}`} className="flex items-center gap-2 text-ink hover:underline">
                    <EnvelopeIcon className="h-4 w-4 text-muted" />
                    <span className="truncate">{email}</span>
                  </a>
                )}
                {phone && (
                  <a href={`tel:${phone}`} className="flex items-center gap-2 text-ink hover:underline">
                    <PhoneIcon className="h-4 w-4 text-muted" />
                    {phone}
                  </a>
                )}
                {linkedinUrl && (
                  <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-ink hover:underline">
                    <LinkIcon className="h-4 w-4 text-muted" />
                    LinkedIn
                  </a>
                )}
              </div>
            )}

            {companies.length > 0 && (
              <div>
                <p className="mb-2 font-display text-xs uppercase tracking-[0.2em] text-muted">Experience</p>
                <div className="flex flex-wrap gap-2">
                  {companies.map((company) => (
                    <Tag key={company}>{company}</Tag>
                  ))}
                </div>
              </div>
            )}

            {keywords.length > 0 && (
              <div>
                <p className="mb-2 font-display text-xs uppercase tracking-[0.2em] text-muted">Skills</p>
                <div className="flex flex-wrap gap-2">
                  {keywords.map((keyword) => (
                    <Tag key={keyword}>{keyword}</Tag>
                  ))}
                </div>
              </div>
            )}

            {logOneOnOne && (
              <Button href={logOneOnOne} size="sm" className="w-full">
                Log a 1:1 with {name.split(" ")[0]}
              </Button>
            )}

            {isAdmin && (
              <div className="space-y-4 border-t border-line pt-5">
                {open && <ResumeOwner resumeId={id} />}
                <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/5" onClick={() => setConfirming(true)}>
                  Delete resume
                </Button>
              </div>
            )}
          </div>

          {signedPdfUrl ? (
            <PdfViewer pdfUrl={`/resumes/${id}/file`} fileName={`${name}.pdf`} />
          ) : (
            <Notice>No PDF on file for this resume.</Notice>
          )}
        </div>
      </Modal>

      <Modal open={confirming} onClose={() => !deleting && setConfirming(false)} title="Delete resume">
        <div className="space-y-5 p-6">
          <p className="text-ink-soft">
            Remove <span className="text-ink">{name}</span> from the resume book? The file is kept for 30 days before it is permanently removed.
          </p>
          <Notice tone="error">{deleteError}</Notice>
          <div className="flex justify-end gap-3">
            <Button size="sm" variant="outline" onClick={() => setConfirming(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button size="sm" variant="danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Deleting" : "Delete"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
