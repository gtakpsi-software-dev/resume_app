"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { feedbackAPI } from "@/lib/api";
import { errorMessage } from "@/lib/feedbackFormat";
import ProtectedRoute from "@/components/ProtectedRoute";
import AlumniTab from "@/components/feedback/AlumniTab";
import ApprovalsTab from "@/components/feedback/ApprovalsTab";
import Hero from "@/components/feedback/Hero";
import OverviewTab from "@/components/feedback/OverviewTab";
import PlanTab from "@/components/feedback/PlanTab";
import SummariesTab from "@/components/feedback/SummariesTab";
import SetBigsTab from "@/components/bigs/SetBigsTab";
import Tabs from "@/components/feedback/Tabs";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import { useAuth } from "@/lib/AuthContext";

const TAB_KEYS = ["overview", "plan", "approvals", "alumni", "summaries", "bigs"];
const NO_PLAN = 409;

const activeTerm = (payload) => {
  if (Array.isArray(payload)) return payload.find((t) => t.active) || null;
  if (payload && Array.isArray(payload.terms)) return payload.terms.find((t) => t.active) || null;
  return payload || null;
};

function PledgeEd() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = TAB_KEYS.includes(params.get("tab")) ? params.get("tab") : "overview";
  const [state, setState] = useState({ loading: true, dashboard: null, term: null, weeks: [], error: "" });
  const [notice, setNotice] = useState("");
  const { hasFeature } = useAuth();

  const load = useCallback(async () => {
    const [dashboard, terms, weeks] = await Promise.allSettled([feedbackAPI.dashboard(), feedbackAPI.terms(), feedbackAPI.weeks()]);
    const failed = [dashboard, terms, weeks].find((r) => r.status === "rejected" && r.reason?.response?.status !== NO_PLAN);
    const term = terms.status === "fulfilled" ? activeTerm(terms.value.data.data) : null;
    setState({
      loading: false,
      dashboard: dashboard.status === "fulfilled" ? dashboard.value.data.data : null,
      term,
      weeks: term && weeks.status === "fulfilled" ? weeks.value.data.data?.weeks || [] : [],
      error: failed ? errorMessage(failed.reason, "Couldn't load the pledge ed dashboard.") : "",
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setTab = (next) => {
    setNotice("");
    router.replace(next === "overview" ? pathname : `${pathname}?tab=${next}`, { scroll: false });
  };

  const changed = (message) => {
    setNotice(message);
    load();
  };

  const { loading, dashboard, term, weeks, error } = state;
  const tabs = [
    { key: "overview", label: "Overview" },
    { key: "plan", label: "Plan" },
    { key: "approvals", label: "Virtual approvals", count: dashboard?.pendingVirtual || 0 },
    { key: "alumni", label: "Alumni 1:1s" },
    ...(hasFeature("aiSummaries") ? [{ key: "summaries", label: "Summaries" }] : []),
    ...(hasFeature("familyTree") ? [{ key: "bigs", label: "Bigs" }] : []),
  ];

  let body;
  if (loading) body = <Spinner />;
  else if (tab === "plan") body = <PlanTab term={term} weeks={weeks} onChanged={changed} />;
  else if (tab === "approvals") body = <ApprovalsTab onChanged={changed} />;
  else if (tab === "alumni") body = <AlumniTab onChanged={changed} />;
  else if (tab === "bigs" && hasFeature("familyTree")) body = <SetBigsTab />;
  else if (tab === "summaries" && hasFeature("aiSummaries")) body = <SummariesTab weeks={weeks} pledges={dashboard?.pledges || []} />;
  else body = <OverviewTab data={dashboard} onChanged={changed} goToPlan={() => setTab("plan")} />;

  const termLabel = term ? `${term.term} ${term.year}` : "No semester plan yet";

  return (
    <>
      <Hero
        eyebrow={`Pledge ed · ${termLabel}`}
        title="Pledge 1:1s"
        description="Weekly progress, averages and combined summaries for every pledge. Individual 1:1s stay with the brother who wrote them."
      />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      <div className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-5 py-4 sm:px-8 sm:py-8">
        {notice && <Notice tone="success">{notice}</Notice>}
        <Notice tone="error">{error}</Notice>
        {body}
      </div>
    </>
  );
}

export default function PledgeEdPage() {
  return (
    <ProtectedRoute role="pledgeEd">
      <Suspense fallback={<Spinner />}>
        <PledgeEd />
      </Suspense>
    </ProtectedRoute>
  );
}
