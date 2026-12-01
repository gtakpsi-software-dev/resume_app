"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { usersAPI } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import AdminWrapper from "@/components/ui/AdminWrapper";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import PeopleList from "@/components/people/PeopleList";
import RosterImport from "@/components/people/RosterImport";
import AddPerson from "@/components/people/AddPerson";
import MemberResume from "@/components/people/MemberResume";
import CrossOver from "@/components/people/CrossOver";
import GraduateBrothers from "@/components/people/GraduateBrothers";
import DirectoryImport from "@/components/people/DirectoryImport";
import DirectoryEditor from "@/components/people/DirectoryEditor";
import CorrectionsQueue from "@/components/people/CorrectionsQueue";
import SemesterCheck from "@/components/people/SemesterCheck";
import ImportChooser from "@/components/people/ImportChooser";

const VIEWS = [
  { key: "all", label: "Everyone", test: (p) => p.isActive },
  { key: "brother", label: "Brothers", test: (p) => p.isActive && p.role === "brother" },
  { key: "pledge", label: "Pledges", test: (p) => p.isActive && p.role === "pledge" },
  { key: "admin", label: "Admins", test: (p) => p.isActive && p.role === "admin" },
  { key: "invited", label: "Not signed up", test: (p) => p.isActive && !p.registered },
  { key: "removed", label: "Removed", test: (p) => !p.isActive },
];

const ACCESS = [
  ["Pledge", "Brothers, Pledges and Alumni pages, plus their own profile. Listed on Pledges."],
  ["Brother", "Same pages. Every brother is on Brothers. Pledges only see the ones open to 1:1s this semester."],
  ["Admin", "Plus this page: roster, roles, crossover, graduation and anyone's resume. Only owners add or remove admins."],
  ["Alumni editor", "Edits the alumni directory. Give it to the VP of Alumni Relations."],
  ["Pledge ed", "Sets 1:1 weeks and quotas, approves virtual 1:1s and sees pledge averages and summaries. Never individual feedback."],
];

const HEADER_ACTIONS = [
  { key: "crossover", label: "Cross over pledges" },
  { key: "graduate", label: "Graduate brothers" },
  { key: "add", label: "Add person" },
  { key: "semester", label: "This semester" },
  { key: "corrections", label: "Corrections" },
  { key: "choose-import", label: "Import", variant: "inverse" },
];

const matches = (person, q) =>
  !q || `${person.firstName} ${person.lastName} ${person.email}`.toLowerCase().includes(q.toLowerCase());

function PeoplePage() {
  const { user, isOwner } = useAuth();
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState(null);
  const [view, setView] = useState("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null);
  const [resumeFor, setResumeFor] = useState(null);
  const [infoFor, setInfoFor] = useState(null);
  const [correctionCounts, setCorrectionCounts] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await usersAPI.list();
      setPeople(data.data);
      setLoadError("");
    } catch (err) {
      setLoadError(err.response?.data?.message || "Couldn't load people. Try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    usersAPI
      .corrections("pending")
      .then(({ data }) => setCorrectionCounts(data.data.counts))
      .catch(() => {});
  }, []);

  const counts = useMemo(
    () => Object.fromEntries(VIEWS.map((v) => [v.key, people.filter(v.test).length])),
    [people]
  );
  const shown = useMemo(() => {
    const test = VIEWS.find((v) => v.key === view).test;
    return people.filter((p) => test(p) && matches(p, query));
  }, [people, view, query]);

  const switchView = (key) => {
    setView(key);
    setSelected(new Set());
  };

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const change = async (ids, changes) => {
    setBusy(true);
    setNotice(null);
    try {
      const { data } = await usersAPI.update(ids, changes);
      await load();
      setSelected(new Set());
      setNotice({ tone: "success", text: `Updated ${data.data.updated} ${data.data.updated === 1 ? "person" : "people"}.` });
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Couldn't save that change." });
    } finally {
      setBusy(false);
    }
  };

  const removePhoto = async (person) => {
    if (!window.confirm(`Remove ${person.firstName} ${person.lastName}'s photo?`)) return;
    setBusy(true);
    setNotice(null);
    try {
      await usersAPI.removePhoto(person.id);
      setPeople((current) => current.map((p) => (p.id === person.id ? { ...p, photoUrl: null } : p)));
      setNotice({ tone: "success", text: "Photo removed." });
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Couldn't remove that photo." });
    } finally {
      setBusy(false);
    }
  };

  const finish = async (text) => {
    setModal(null);
    await load();
    setNotice({ tone: "success", text });
  };

  const resumeChanged = async (text) => {
    await load();
    setNotice({ tone: "success", text });
  };

  const resumePerson = people.find((p) => p.id === resumeFor);
  const infoPerson = people.find((p) => p.id === infoFor);
  const waiting = correctionCounts?.pending || 0;
  const selectedIds = shown.filter((p) => selected.has(p.id)).map((p) => p.id);
  const bulkActions =
    view === "removed"
      ? [{ label: "Restore access", changes: { isActive: true } }]
      : [
          { label: "Make brothers", changes: { role: "brother" } },
          { label: "Make pledges", changes: { role: "pledge" } },
          { label: "Remove access", changes: { isActive: false } },
        ];

  return (
    <>
      <section className="bg-navy text-paper">
        <div className="mx-auto max-w-7xl px-5 pb-5 pt-5 sm:px-8 sm:pb-8 sm:pt-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold-light sm:text-sm">Admin</p>
              <h1 className="mt-2 font-display text-xl uppercase tracking-[0.12em] sm:text-3xl">People</h1>
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3 xl:flex xl:w-auto xl:gap-3">
              {HEADER_ACTIONS.map(({ key, label, variant }) => (
                <Button key={key} variant={variant || "light"} size="sm" className="w-full xl:w-auto" onClick={() => setModal(key)}>
                  {key === "corrections" && waiting ? `${label} (${waiting})` : label}
                </Button>
              ))}
            </div>
          </div>
          <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-6 lg:grid-cols-5">
            {ACCESS.map(([role, access], i) => (
              <div key={role} className={`rounded-2xl border border-paper/15 px-4 py-3 lg:col-span-1 ${i < 3 ? "sm:col-span-2" : "sm:col-span-3"}`}>
                <dt className="font-display uppercase tracking-[0.12em]">{role}</dt>
                <dd className="text-paper/85">{access}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="sticky top-header z-30 border-b border-line bg-paper">
        <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-5 py-2.5 sm:px-8 sm:py-3">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => switchView(v.key)}
              className={`min-h-11 shrink-0 rounded-full border px-4 py-2 text-xs transition-colors sm:min-h-0 ${
                view === v.key ? "border-navy bg-navy text-paper" : "border-line text-ink-soft hover:border-navy hover:text-ink"
              }`}
            >
              {v.label} <span className={view === v.key ? "text-paper/85" : "text-muted"}>{counts[v.key] ?? 0}</span>
            </button>
          ))}
          <label className="ml-auto flex shrink-0 items-center gap-2 rounded-full border border-line px-4 py-2 focus-within:border-navy">
            <MagnifyingGlassIcon className="h-4 w-4 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search people"
              className="w-28 bg-transparent text-base focus:outline-none sm:w-44 sm:text-sm"
            />
          </label>
        </div>
      </div>

      <section className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-5 py-8 sm:px-8">
        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-full bg-navy px-5 py-2.5 text-paper">
            <span className="mr-auto text-sm">{selectedIds.length} selected</span>
            {bulkActions.map((action) => (
              <Button key={action.label} variant="light" size="sm" disabled={busy} onClick={() => change(selectedIds, action.changes)}>
                {action.label}
              </Button>
            ))}
            <button type="button" onClick={() => setSelected(new Set())} className="text-sm text-paper/85 hover:text-paper">
              Clear
            </button>
          </div>
        )}

        {loading ? (
          <Spinner />
        ) : loadError ? (
          <Notice tone="error">{loadError}</Notice>
        ) : shown.length === 0 ? (
          <EmptyState
            title={query ? "No matches" : "Nobody here yet"}
            description={query ? "Try a different name or email." : "Import the chapter roster to give brothers and pledges access."}
            action={!query && people.length === 0 && <Button onClick={() => setModal("import")}>Import roster</Button>}
          />
        ) : (
          <PeopleList
            people={shown}
            selfId={user?.id ? String(user.id) : ""}
            isOwner={isOwner}
            selected={selected}
            onToggle={toggle}
            onToggleAll={(ids) => setSelected(new Set(ids))}
            onChange={change}
            onResume={setResumeFor}
            onInfo={setInfoFor}
            onRemovePhoto={removePhoto}
            busy={busy}
          />
        )}
      </section>

      <Modal open={modal === "choose-import"} onClose={() => setModal(null)} title="Import">
        <ImportChooser onPick={setModal} />
      </Modal>
      <Modal open={modal === "import"} onClose={() => setModal(null)} title="Import a new pledge class" size="wide">
        <RosterImport onDone={finish} onCancel={() => setModal(null)} />
      </Modal>
      <Modal
        open={Boolean(resumePerson)}
        onClose={() => setResumeFor(null)}
        title={resumePerson ? `${resumePerson.firstName} ${resumePerson.lastName}` : ""}
        size="wide"
      >
        {resumePerson && <MemberResume key={resumePerson.id} person={resumePerson} onChanged={resumeChanged} />}
      </Modal>
      <Modal open={modal === "directory"} onClose={() => setModal(null)} title="Import the brotherhood directory" size="wide">
        <DirectoryImport onDone={finish} onCancel={() => setModal(null)} />
      </Modal>
      <Modal open={modal === "corrections"} onClose={() => { setModal(null); load(); }} title="Corrections" size="wide">
        <CorrectionsQueue onCounts={setCorrectionCounts} />
      </Modal>
      <Modal open={modal === "semester"} onClose={() => setModal(null)} title="This semester" size="wide">
        <SemesterCheck />
      </Modal>
      <Modal
        open={Boolean(infoPerson)}
        onClose={() => {
          setInfoFor(null);
          load();
        }}
        title={infoPerson ? `${infoPerson.firstName} ${infoPerson.lastName}` : ""}
        size="wide"
      >
        {infoPerson && <DirectoryEditor key={infoPerson.id} personId={infoPerson.id} onSaved={(text) => setNotice({ tone: "success", text })} />}
      </Modal>
      <Modal open={modal === "crossover"} onClose={() => setModal(null)} title="Cross over pledges" size="wide">
        <CrossOver onDone={finish} onCancel={() => setModal(null)} />
      </Modal>
      <Modal open={modal === "graduate"} onClose={() => setModal(null)} title="Graduate brothers" size="wide">
        <GraduateBrothers onChanged={load} onClose={() => setModal(null)} />
      </Modal>
      <Modal open={modal === "add"} onClose={() => setModal(null)} title="Add person">
        <AddPerson onDone={finish} onCancel={() => setModal(null)} />
      </Modal>
    </>
  );
}

export default function People() {
  return (
    <AdminWrapper>
      <PeoplePage />
    </AdminWrapper>
  );
}
