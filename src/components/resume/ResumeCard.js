"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRightIcon, BriefcaseIcon, EnvelopeIcon, LinkIcon, PhoneIcon, PlusIcon } from "@heroicons/react/24/outline";
import LineIcon from "@/components/ui/LineIcon";
import { CheckIcon } from "@heroicons/react/24/solid";
import { useAuth } from "@/lib/AuthContext";
import { membersAPI, resumeAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import Avatar from "@/components/ui/Avatar";
import Tag from "@/components/ui/Tag";
import CardName from "@/components/ui/CardName";
import { StarButton, StarCorner } from "@/components/ui/StarToggle";
import ResumeOwner from "./ResumeOwner";
import MemberDetails from "./MemberDetails";

const PdfViewer = dynamic(() => import("./PdfViewer"), { ssr: false, loading: () => <Spinner /> });

const MET_SURFACE =
  "border-[color-mix(in_srgb,var(--color-success)_28%,var(--color-line))] bg-[color-mix(in_srgb,var(--color-success)_6%,var(--color-paper))]";

const known = (value) => value && value !== "Unspecified";
const safeUrl = (url) => (/^https?:\/\//i.test(url || "") ? url : "");

const CHIP = "inline-flex h-6 items-center rounded-full border px-2.5 pt-px text-xs leading-none";
const CHIP_PC = "border-gold bg-paper font-semibold text-gold-deep";
const CHIP_PLAIN = "border-line bg-mist text-ink-soft";

export default function ResumeCard({ resume, onDelete, logOneOnOne, met = false, star = null }) {
  const { isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [member, setMember] = useState(null);

  const { id, resumeId, ownerId, name, altName, major, graduationYear, pledgeClass, standing, signedPdfUrl, photoUrl, email, phone, linkedin, companies = [], keywords = [], reasons = [] } = resume;
  const chips = [
    pledgeClass && { key: "pc", label: pledgeClass, title: "Pledge class", tone: CHIP_PC },
    known(graduationYear) && { key: "class", label: `Class of ${graduationYear}`, title: "Graduation", tone: CHIP_PLAIN },
    standing && { key: "standing", label: standing, title: "Standing", tone: CHIP_PLAIN },
  ].filter(Boolean);
  const shownCompanies = companies.slice(0, 2);
  const linkedinUrl = safeUrl(linkedin);
  const resumeKey = resumeId === undefined ? id : resumeId;
  const hasResume = Boolean(resumeKey);

  useEffect(() => {
    if (!open || !ownerId) return undefined;
    let cancelled = false;
    membersAPI
      .get(ownerId)
      .then(({ data }) => !cancelled && setMember(data.data))
      .catch(() => !cancelled && setMember(null));
    return () => {
      cancelled = true;
    };
  }, [open, ownerId]);

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await resumeAPI.delete(resumeKey);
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
      <div className="group relative h-full min-w-0">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`flex h-full w-full min-w-0 flex-col break-words rounded-[30px] border p-6 text-left transition group-hover:-translate-y-0.5 group-hover:border-gold group-hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright ${met ? MET_SURFACE : "border-line bg-paper"}`}
        >
          <div className="flex w-full items-start gap-4">
            <span className="relative flex shrink-0">
              <Avatar name={name} photoUrl={photoUrl} size="lg" />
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
              <CardName name={name} reserve={logOneOnOne ? "pr-[4.5rem]" : star ? "pr-7" : ""} reserveBoth={Boolean(logOneOnOne)} />
              <p className="mt-1 h-5 truncate text-sm text-muted">{known(major) ? major : ""}</p>
            </div>
          </div>

          {shownCompanies.length > 0 && (
            <p className="mt-4 flex items-center gap-2 text-sm text-ink-soft">
              <LineIcon icon={BriefcaseIcon} />
              <span className="truncate">
                {shownCompanies.join(" · ")}
                {companies.length > 2 && <span className="text-muted"> +{companies.length - 2}</span>}
              </span>
            </p>
          )}

          {reasons.length > 0 && <p className="mt-3 truncate text-xs text-muted">{reasons.join(" · ")}</p>}
          <div className="mt-auto flex w-full items-end justify-between gap-3 pt-5">
            {chips.length > 0 ? (
              <span className="flex min-w-0 flex-wrap gap-1.5">
                {chips.map((chip) => (
                  <span key={chip.key} className={`${CHIP} ${chip.tone}`} title={chip.title}>
                    {chip.label}
                  </span>
                ))}
              </span>
            ) : (
              <span />
            )}
            <ArrowRightIcon className="mb-1 h-4 w-4 shrink-0 text-navy opacity-50 transition group-hover:translate-x-0.5 group-hover:text-gold-deep group-hover:opacity-100" aria-hidden="true" />
          </div>
        </button>
        {logOneOnOne && (
          <Link
            href={logOneOnOne}
            aria-label={`Log a 1:1 with ${name}`}
            title="Log a 1:1"
            className="absolute right-[25px] top-[19px] inline-flex h-8 items-center gap-1 rounded-full border border-navy bg-paper px-3 font-display text-[0.7rem] uppercase tracking-[0.14em] text-navy transition before:absolute before:-inset-1.5 before:content-[''] hover:bg-navy hover:text-paper group-hover:-translate-y-0.5"
          >
            <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
            1:1
          </Link>
        )}
        {star && <StarCorner star={star} name={name} className="right-[13px] top-[13px]" />}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={name} size={hasResume ? "document" : "wide"}>
        <div className={`grid gap-6 p-6 ${hasResume ? "lg:grid-cols-[260px_1fr]" : ""}`}>
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <Avatar name={name} photoUrl={photoUrl} size="lg" />
              <div className="min-w-0 text-ink-soft">
                {altName && <p className="text-sm text-muted">Also goes by {altName}</p>}
                {(pledgeClass || standing) && (
                  <p className="text-xs uppercase tracking-[0.15em] text-muted">
                    {[pledgeClass && `PC ${pledgeClass}`, standing].filter(Boolean).join(" · ")}
                  </p>
                )}
                {(known(major) || known(graduationYear)) && (
                  <p>{[known(major) && major, known(graduationYear) && `Class of ${graduationYear}`].filter(Boolean).join(" · ")}</p>
                )}
                {star && (
                  <div className="-ml-3 mt-1">
                    <StarButton star={star} name={name} />
                  </div>
                )}
              </div>
            </div>

            {(email || phone || linkedinUrl) && (
              <div className="space-y-2 text-sm max-sm:space-y-0">
                {email && (
                  <a href={`mailto:${email}`} className="flex items-center gap-2 text-ink hover:underline max-sm:min-h-11">
                    <LineIcon icon={EnvelopeIcon} />
                    <span className="truncate">{email}</span>
                  </a>
                )}
                {phone && (
                  <a href={`tel:${phone}`} className="flex items-center gap-2 text-ink hover:underline max-sm:min-h-11">
                    <LineIcon icon={PhoneIcon} />
                    {phone}
                  </a>
                )}
                {linkedinUrl && (
                  <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-ink hover:underline max-sm:min-h-11">
                    <LineIcon icon={LinkIcon} />
                    LinkedIn
                  </a>
                )}
              </div>
            )}

            <MemberDetails member={member} />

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

            {isAdmin && hasResume && (
              <div className="space-y-4 border-t border-line pt-5">
                {open && <ResumeOwner resumeId={resumeKey} />}
                <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/5" onClick={() => setConfirming(true)}>
                  Delete resume
                </Button>
              </div>
            )}
          </div>

          {hasResume &&
            (signedPdfUrl ? (
              <PdfViewer pdfUrl={`/resumes/${resumeKey}/file`} fileName={`${name}.pdf`} />
            ) : (
              <Notice>No PDF on file for this resume.</Notice>
            ))}
          {!hasResume && <p className="text-sm text-muted">No resume on file yet.</p>}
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
