"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { EnvelopeIcon, LinkIcon, PhoneIcon } from "@heroicons/react/24/outline";
import LineIcon from "@/components/ui/LineIcon";
import { membersAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import Avatar from "@/components/ui/Avatar";
import Tag from "@/components/ui/Tag";
import { StarButton } from "@/components/ui/StarToggle";
import MemberDetails from "./MemberDetails";
import LineageSection from "@/components/tree/LineageSection";

const PdfViewer = dynamic(() => import("./PdfViewer"), { ssr: false, loading: () => <Spinner /> });

export const known = (value) => value && value !== "Unspecified";
const safeUrl = (url) => (/^https?:\/\//i.test(url || "") ? url : "");

function TagGroup({ title, items }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="mb-2 font-display text-xs uppercase tracking-[0.2em] text-muted">{title}</p>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Tag key={item}>{item}</Tag>
        ))}
      </div>
    </div>
  );
}

export default function ProfileModal({ resume, open, onClose, star = null, logOneOnOne, lineage, children }) {
  const [member, setMember] = useState(null);
  const { id, resumeId, ownerId, name, altName, major, graduationYear, pledgeClass, standing, signedPdfUrl, photoUrl, email, phone, linkedin, companies = [], keywords = [] } = resume;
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

  return (
    <Modal open={open} onClose={onClose} title={name} size={hasResume ? "document" : "wide"}>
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

          {lineage === undefined ? ownerId && <LineageSection kind="user" id={ownerId} /> : lineage}

          <TagGroup title="Experience" items={companies} />
          <TagGroup title="Skills" items={keywords} />

          {logOneOnOne && (
            <Button href={logOneOnOne} size="sm" className="w-full">
              Log a 1:1 with {name.split(" ")[0]}
            </Button>
          )}

          {children}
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
  );
}
