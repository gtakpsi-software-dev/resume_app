"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { feedbackAPI } from "@/lib/api";
import { errorMessage } from "@/lib/feedbackFormat";
import ProtectedRoute from "@/components/ProtectedRoute";
import Hero from "@/components/feedback/Hero";
import { pledgeOf } from "@/components/feedback/MySubmission";
import OneOnOneForm from "@/components/feedback/OneOnOneForm";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Spinner from "@/components/ui/Spinner";

function EditOneOnOne() {
  const { id } = useParams();
  const router = useRouter();
  const [state, setState] = useState({ loading: true, saved: null, error: "" });

  useEffect(() => {
    feedbackAPI
      .mine()
      .then(({ data }) => {
        const saved = (data.data?.entries || []).find((item) => String(item.id) === String(id)) || null;
        setState({ loading: false, saved, error: "" });
      })
      .catch((err) => setState({ loading: false, saved: null, error: errorMessage(err, "Couldn't load this 1:1.") }));
  }, [id]);

  const { loading, saved, error } = state;
  let body;
  if (loading) body = <Spinner />;
  else if (!saved || !saved.editable) {
    body = (
      <div className="mx-auto max-w-2xl px-5 py-8 sm:px-8">
        <EmptyState
          title={saved ? "This 1:1 is locked" : "1:1 not found"}
          description={error || (saved ? "1:1s can only be edited until that week's deadline." : "It may have been deleted.")}
          action={<Button variant="outline" href="/one-on-ones">Back to my 1:1s</Button>}
        />
      </div>
    );
  } else {
    const pledge = pledgeOf(saved);
    body = (
      <OneOnOneForm
        pledges={[pledge]}
        saved={{ ...saved, pledge }}
        onDone={() => router.push("/one-on-ones")}
      />
    );
  }

  return (
    <>
      <Hero eyebrow="Pledge 1:1s" title="Edit 1:1" width="max-w-2xl" />
      <div className="flex-1">{body}</div>
    </>
  );
}

export default function EditOneOnOnePage() {
  return (
    <ProtectedRoute role="brother">
      <EditOneOnOne />
    </ProtectedRoute>
  );
}
