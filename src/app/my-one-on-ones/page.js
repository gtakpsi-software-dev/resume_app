"use client";

import { useEffect, useState } from "react";
import { feedbackAPI } from "@/lib/api";
import { errorMessage } from "@/lib/feedbackFormat";
import ProtectedRoute from "@/components/ProtectedRoute";
import Hero from "@/components/feedback/Hero";
import ProgressView from "@/components/feedback/ProgressView";
import WeekSwitcher from "@/components/feedback/WeekSwitcher";
import useWeekSelection from "@/components/feedback/useWeekSelection";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

function MyProgress() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const selection = useWeekSelection(data);

  useEffect(() => {
    feedbackAPI
      .me()
      .then(({ data: res }) => setData(res.data || {}))
      .catch((err) => {
        setData({});
        setError(errorMessage(err, "Couldn't load your 1:1 progress."));
      });
  }, []);

  return (
    <>
      <Hero
        eyebrow="Pledge 1:1s"
        title="My 1:1s"
        description="Your weekly progress and brothers' feedback, combined. Individual notes and names stay private."
        width="max-w-4xl"
      >
        <WeekSwitcher {...selection} />
      </Hero>
      <div className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-5 py-4 sm:px-8 sm:py-8">
        <Notice tone="error">{error}</Notice>
        {data ? <ProgressView data={data} week={selection.week} /> : <Spinner />}
      </div>
    </>
  );
}

export default function MyProgressPage() {
  return (
    <ProtectedRoute role="pledgeOnly">
      <MyProgress />
    </ProtectedRoute>
  );
}
