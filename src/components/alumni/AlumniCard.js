"use client";

import { useState } from "react";
import { ArrowRightIcon, BriefcaseIcon, EnvelopeIcon, PhoneIcon } from "@heroicons/react/24/outline";
import LineIcon from "@/components/ui/LineIcon";
import Button, { buttonClass } from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Notice from "@/components/ui/Notice";
import Tag from "@/components/ui/Tag";
import { StarButton, StarCorner } from "@/components/ui/StarToggle";
import CardName from "@/components/ui/CardName";
import initials from "@/lib/initials";

const role = ({ position, company }) => [position, company].filter(Boolean).join(" at ");

export function AlumniDetails({ alum, canSeeContact, onEdit, onClose, star = null, children }) {
  const { name, altName, industry, classLabel, location, major, linkedin, chapterRoles, email, phone, hasContact, status } = alum;
  const work = role(alum);
  const meta = [classLabel, location].filter(Boolean);

  return (
    <div className="space-y-6 p-6">
      <div className="space-y-2 text-ink-soft">
        {work && <p className="text-ink">{work}</p>}
        {meta.length > 0 && <p className="text-sm">{meta.join(" · ")}</p>}
        {altName && <p className="text-sm text-muted">Also goes by {altName}</p>}
        {star && (
          <div className="-ml-3">
            <StarButton star={star} name={name} />
          </div>
        )}
      </div>

      {(industry || major || status === "deceased") && (
        <div className="flex flex-wrap gap-2">
          {status === "deceased" && <Tag tone="dark">Deceased</Tag>}
          {industry && <Tag>{industry}</Tag>}
          {major && <Tag>{major}</Tag>}
        </div>
      )}

      {chapterRoles && (
        <div>
          <p className="mb-1 font-display text-xs uppercase tracking-[0.2em] text-muted">In the chapter</p>
          <p className="text-sm text-ink-soft">{chapterRoles}</p>
        </div>
      )}

      {canSeeContact && (email || phone) && (
        <div className="space-y-2 text-sm">
          {email && (
            <a href={`mailto:${email}`} className="flex items-center gap-2 text-ink hover:underline">
              <LineIcon icon={EnvelopeIcon} />
              <span className="truncate">{email}</span>
            </a>
          )}
          {phone && (
            <a href={`tel:${phone}`} className="flex items-center gap-2 text-ink hover:underline">
              <LineIcon icon={PhoneIcon} />
              {phone}
            </a>
          )}
        </div>
      )}

      {!canSeeContact && hasContact && <Notice>The chapter has contact details on file. Ask an officer to connect you.</Notice>}

      {linkedin && (
        <a href={linkedin} target="_blank" rel="noopener noreferrer" className={buttonClass({ size: "sm" })}>
          View LinkedIn
        </a>
      )}

      {!work && !linkedin && !hasContact && !chapterRoles && (
        <p className="text-sm text-muted">This is all the chapter has on file for {name.split(" ")[0]}.</p>
      )}

      {children}

      {onEdit && (
        <div className="border-t border-line pt-5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              onClose?.();
              onEdit(alum.id);
            }}
          >
            Edit details
          </Button>
        </div>
      )}
    </div>
  );
}

export default function AlumniCard({ alum, canSeeContact, onEdit, star = null }) {
  const [open, setOpen] = useState(false);
  const { name, industry, classLabel, location, reasons = [] } = alum;
  const work = role(alum);
  const meta = [classLabel, location].filter(Boolean);
  const note = reasons.length ? reasons.join(" · ") : industry;

  return (
    <>
      <div className="group relative h-full min-w-0">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-full w-full min-w-0 flex-col break-words rounded-[30px] border border-line bg-paper p-6 text-left transition group-hover:-translate-y-0.5 group-hover:border-gold group-hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright"
        >
          <div className="flex w-full items-start gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-navy font-display text-lg tracking-[0.08em] text-gold-light">
              {initials(name)}
            </span>
            <div className="min-w-0 flex-1">
              <CardName name={name} reserve={star ? "pr-7" : ""} />
              <p className="mt-1 h-5 truncate text-sm text-muted">{meta.join(" · ")}</p>
            </div>
          </div>

          {work && (
            <p className="mt-5 flex items-start gap-2 text-sm text-ink-soft">
              <LineIcon icon={BriefcaseIcon} />
              <span className="line-clamp-2">{work}</span>
            </p>
          )}

          <div className="mt-auto flex w-full items-end justify-between gap-3 pt-5">
            <p className="truncate text-xs text-muted">{note}</p>
            <span className="flex shrink-0 items-center gap-1 font-display text-xs uppercase tracking-[0.15em] text-navy opacity-60 transition group-hover:text-gold-deep group-hover:opacity-100">
              View
              <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </button>
        {star && <StarCorner star={star} name={name} className="right-[13px] top-[13px]" />}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={name}>
        <AlumniDetails alum={alum} canSeeContact={canSeeContact} onEdit={onEdit} onClose={() => setOpen(false)} star={star} />
      </Modal>
    </>
  );
}
