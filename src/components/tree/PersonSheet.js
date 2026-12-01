"use client";

import { useEffect, useState } from "react";
import { lineageAPI } from "@/lib/api";
import { pledgeClassLabel } from "@/lib/pledgeClass";
import Modal from "@/components/ui/Modal";
import Spinner from "@/components/ui/Spinner";
import ProfileModal from "@/components/resume/ProfileModal";
import { AlumniDetails } from "@/components/alumni/AlumniCard";
import LineageSection from "./LineageSection";

const MEMBER_TYPES = new Set(["brother", "pledge"]);

function useCard(person, loadEntry) {
  const [card, setCard] = useState({ loading: true, data: null });

  useEffect(() => {
    let cancelled = false;
    const load =
      person.type === "alum"
        ? lineageAPI.alum(person.id).then(({ data }) => data.data)
        : MEMBER_TYPES.has(person.type) && person.kind === "user"
          ? loadEntry(person)
          : Promise.resolve(null);
    setCard({ loading: true, data: null });
    load
      .then((data) => !cancelled && setCard({ loading: false, data: data || null }))
      .catch(() => !cancelled && setCard({ loading: false, data: null }));
    return () => {
      cancelled = true;
    };
  }, [person, loadEntry]);

  return card;
}

function PlainInfo({ person }) {
  const pc = pledgeClassLabel(person.pledgeClass);
  const label = { alum: "Alum", brother: "Brother", pledge: "Pledge" }[person.type] || "Former member";
  return (
    <div className="space-y-1 text-ink-soft">
      <p className="text-xs uppercase tracking-[0.15em] text-muted">{[label, pc && `PC ${pc}`].filter(Boolean).join(" · ")}</p>
      {person.detail && <p>{person.detail}</p>}
    </div>
  );
}

export default function PersonSheet({ person, loadEntry, onClose, onOpen, onShow }) {
  const card = useCard(person, loadEntry);
  const name = person.name || "Former member";

  const lineage = (
    <div className="space-y-3">
      <LineageSection kind={person.kind} id={person.id} onOpen={onOpen} showTreeLink={false} />
      <button type="button" onClick={() => onShow(person)} className="hit text-xs text-navy underline underline-offset-4">
        Show in the tree
      </button>
    </div>
  );

  if (card.data && MEMBER_TYPES.has(person.type)) {
    return <ProfileModal resume={card.data} open onClose={onClose} lineage={lineage} />;
  }

  return (
    <Modal open onClose={onClose} title={name}>
      {card.loading ? (
        <Spinner />
      ) : card.data ? (
        <AlumniDetails alum={card.data.alum} canSeeContact={card.data.canSeeContact}>
          {lineage}
        </AlumniDetails>
      ) : (
        <div className="space-y-6 p-6">
          <PlainInfo person={person} />
          {lineage}
        </div>
      )}
    </Modal>
  );
}
