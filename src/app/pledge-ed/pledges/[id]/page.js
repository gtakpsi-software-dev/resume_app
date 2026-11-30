"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { feedbackAPI } from "@/lib/api";
import { errorMessage } from "@/lib/feedbackFormat";
import ProtectedRoute from "@/components/ProtectedRoute";
import ProgressView from "@/components/feedback/ProgressView";
import Avatar from "@/components/ui/Avatar";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

function PledgeLens() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    feedbackAPI
      .pledge(id)
      .then(({ data: res }) => setData(res.data || {}))
      .catch((err) => {
        setData({});
        setError(errorMessage(err, "Couldn't load this pledge."));
      });
  }, [id]);

  const pledge = data?.pledge;
  return (
    <>
      <section className="bg-navy text-paper">
        <div className="mx-auto flex max-w-4xl items-end gap-4 px-5 pb-5 pt-5 sm:px-8 sm:pb-8 sm:pt-10">
          {pledge && <Avatar name={pledge.name} photoUrl={pledge.photoUrl} size="lg" tone="paper" />}
          <div className="min-w-0">
            <Link href="/pledge-ed" className="text-xs uppercase tracking-[0.3em] text-gold hover:text-gold-bright">
              ← Pledge ed
            </Link>
            <h1 className="mt-2 truncate font-display text-xl uppercase tracking-[0.12em] sm:text-3xl">{pledge?.name || "Pledge"}</h1>
            {pledge?.pledgeClass && <p className="mt-1 text-sm text-paper/70">{pledge.pledgeClass}</p>}
          </div>
        </div>
      </section>
      <div className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-5 py-4 sm:px-8 sm:py-8">
        <Notice tone="error">{error}</Notice>
        {data ? <ProgressView data={data} showHabits /> : <Spinner />}
      </div>
    </>
  );
}

export default function PledgeLensPage() {
  return (
    <ProtectedRoute role="pledgeEd">
      <PledgeLens />
    </ProtectedRoute>
  );
}
