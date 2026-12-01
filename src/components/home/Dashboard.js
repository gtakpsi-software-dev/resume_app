"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { dashboardAPI } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import { errorMessage } from "@/lib/feedbackFormat";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import AdminHome from "./AdminHome";
import AlumniToolsHome from "./AlumniToolsHome";
import BrotherHome from "./BrotherHome";
import PledgeEdHome from "./PledgeEdHome";
import PledgeHome from "./PledgeHome";

function Greeting({ name }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const submit = (event) => {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/brothers?q=${encodeURIComponent(q)}` : "/brothers");
  };
  return (
    <section className="bg-navy text-paper">
      <div className="mx-auto max-w-7xl px-5 pb-6 pt-6 sm:px-8 sm:pb-10 sm:pt-12">
        <p className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold-light sm:text-sm">Epsilon Sigma</p>
        <h1 className="mt-1 font-display text-xl uppercase tracking-[0.1em] sm:mt-2 sm:text-4xl">Welcome back{name ? `, ${name}` : ""}</h1>
        <form onSubmit={submit} role="search" className="mt-4 flex max-w-2xl items-center gap-2 rounded-full bg-paper p-1.5 pl-4 text-ink ring-gold-bright/60 focus-within:ring-2 sm:mt-6 sm:pl-5">
          <MagnifyingGlassIcon className="h-5 w-5 shrink-0 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a brother"
            enterKeyHint="search"
            aria-label="Search brothers"
            className="min-h-11 min-w-0 flex-1 bg-transparent py-2 text-base placeholder:text-muted/70 focus:outline-none"
          />
          <button type="submit" className="min-h-11 rounded-full bg-gold px-5 py-2.5 font-display text-xs uppercase tracking-[0.18em] text-navy-deep hover:bg-gold-bright">
            Search
          </button>
        </form>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    dashboardAPI
      .home()
      .then(({ data: res }) => setData(res.data || {}))
      .catch((err) => {
        setData({});
        setError(errorMessage(err, "Couldn't load your dashboard."));
      });
  }, []);

  const cards = data && [
    data.pledge && <PledgeHome key="pledge" data={data.pledge} />,
    data.brother && <BrotherHome key="brother" data={data.brother} />,
    data.pledgeEd && <PledgeEdHome key="pledgeEd" data={data.pledgeEd} />,
    data.alumni && <AlumniToolsHome key="alumni" data={data.alumni} />,
    data.admin && <AdminHome key="admin" data={data.admin} />,
  ].filter(Boolean);

  return (
    <>
      <Greeting name={user?.firstName} />
      <div className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 sm:px-8">
        <Notice tone="error">{error}</Notice>
        {data ? <div className="grid items-start gap-5 lg:grid-cols-2">{cards}</div> : <Spinner />}
      </div>
    </>
  );
}
