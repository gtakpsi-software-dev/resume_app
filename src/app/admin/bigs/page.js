"use client";

import { useCallback, useEffect, useState } from "react";
import { bigsAPI } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import { pledgeClassLabel } from "@/lib/pledgeClass";
import AdminWrapper from "@/components/ui/AdminWrapper";
import Button from "@/components/ui/Button";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import { Input } from "@/components/ui/Field";
import BigPicker from "@/components/bigs/BigPicker";

const card = "rounded-[30px] border border-line bg-paper p-5 sm:p-6";
const heading = "font-display uppercase tracking-[0.1em] text-ink";
const pcText = (pc) => (pledgeClassLabel(pc) ? `PC ${pledgeClassLabel(pc)}` : "");

function Row({ title, detail, children }) {
  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-ink">{title}</p>
        {detail && <p className="text-xs text-muted">{detail}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </li>
  );
}

function SetAnyBig({ onDone, busy, run }) {
  const [little, setLittle] = useState(null);
  return (
    <div className="space-y-3">
      {!little ? (
        <BigPicker label="Find the brother or alum" placeholder="Whose big are you setting?" onPick={setLittle} />
      ) : (
        <>
          <p className="text-sm text-ink">
            Setting the big for <strong className="font-semibold">{little.name}</strong>{" "}
            <button type="button" onClick={() => setLittle(null)} className="hit text-xs text-muted underline underline-offset-4">change</button>
          </p>
          {little.kind === "lineage" ? (
            <p className="text-sm text-muted">Former members don&apos;t need a big here.</p>
          ) : (
            <BigPicker
              label="Find their big"
              disabled={busy}
              onPick={async (big) => {
                const save = little.kind === "user" ? bigsAPI.setForUser : bigsAPI.setForAlum;
                const saved = await run(() => save(little.id, { kind: big.kind, id: big.id }), `${big.name} is now ${little.name}'s big.`);
                if (!saved) return;
                setLittle(null);
                onDone();
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function AddFormer({ run, busy }) {
  const [form, setForm] = useState({ name: "", pledgeClass: "", family: "", displayMode: "named" });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    const body = { name: form.name, displayMode: form.displayMode, ...(form.pledgeClass && { pledgeClass: form.pledgeClass }), ...(form.family && { family: form.family }) };
    const saved = await run(() => bigsAPI.addLineage(body), `${form.name} was added as a former member.`);
    if (saved) setForm({ name: "", pledgeClass: "", family: "", displayMode: "named" });
  };
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <Input value={form.name} onChange={set("name")} placeholder="Name" maxLength={80} aria-label="Name" />
      <Input value={form.pledgeClass} onChange={set("pledgeClass")} placeholder="Pledge class, e.g. Fall 2021" aria-label="Pledge class" />
      <Input value={form.family} onChange={set("family")} placeholder="Family" maxLength={60} aria-label="Family" />
      <label className="flex min-h-12 items-center gap-2 text-sm text-ink-soft">
        <input
          type="checkbox"
          checked={form.displayMode === "anonymous"}
          onChange={(e) => setForm((f) => ({ ...f, displayMode: e.target.checked ? "anonymous" : "named" }))}
          className="h-4 w-4 accent-navy"
        />
        Show without a name in the tree
      </label>
      <div className="sm:col-span-2">
        <Button type="submit" size="sm" disabled={busy || !form.name.trim()}>Add former member</Button>
      </div>
    </form>
  );
}

function BigsPage() {
  const { hasFeature } = useAuth();
  const familyTree = hasFeature("familyTree");
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: res } = await bigsAPI.queue();
      setData(res.data);
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Couldn't load bigs." });
    }
  }, []);

  useEffect(() => {
    if (familyTree) load();
  }, [familyTree, load]);

  const run = async (request, success) => {
    setBusy(true);
    setNotice(null);
    try {
      await request();
      setNotice({ tone: "success", text: success });
      await load();
      return true;
    } catch (err) {
      setNotice({ tone: "error", text: err.response?.data?.message || "Couldn't save that." });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const body = !familyTree ? (
    <Notice tone="error">The family tree is turned off. An owner can turn it on under Features.</Notice>
  ) : !data ? (
    <Spinner />
  ) : (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className={`${card} lg:col-span-2`}>
        <h2 className={heading}>To check</h2>
        {!data.lineage.length && !data.confirmations.length ? (
          <p className="mt-3 text-sm text-muted">Nothing waiting.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {data.lineage.map((l) => (
              <Row key={l.id} title={`${l.name} (not in the app)`} detail={[pcText(l.pledgeClass), l.family, l.askedBy && `Added by ${l.askedBy}`].filter(Boolean).join(" · ")}>
                <Button size="sm" disabled={busy} onClick={() => run(() => bigsAPI.approveLineage(l.id, "named"), `${l.name} approved.`)}>Approve</Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => bigsAPI.approveLineage(l.id, "anonymous"), `${l.name} approved without a name.`)}>
                  Approve unnamed
                </Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => bigsAPI.rejectLineage(l.id), `${l.name} removed.`)}>Reject</Button>
              </Row>
            ))}
            {data.confirmations.map((c) => (
              <Row key={c.id} title={`${c.name} → ${c.big.name}`} detail={c.waitingOnBig ? "Also waiting on their big to confirm" : "Their big is an alum"}>
                <Button size="sm" disabled={busy} onClick={() => run(() => bigsAPI.confirmUser(c.id), `Confirmed ${c.name}'s big.`)}>Confirm</Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => bigsAPI.rejectUser(c.id), `Cleared ${c.name}'s big.`)}>Reject</Button>
              </Row>
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <h2 className={heading}>Family doesn&apos;t match their big</h2>
        {!data.mismatches.length ? (
          <p className="mt-3 text-sm text-muted">Every brother&apos;s family matches their big&apos;s.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {data.mismatches.map((m) => (
              <Row key={m.id} title={m.name} detail={`${m.family} in the directory · big ${m.big.name} is ${m.bigFamily}`} />
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <h2 className={heading}>Editing</h2>
        <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={data.locked}
            disabled={busy}
            onChange={(e) => run(() => bigsAPI.setLocked(e.target.checked), e.target.checked ? "Bigs are locked." : "Members can set their big again.")}
            className="mt-0.5 h-4 w-4 accent-navy"
          />
          <span>
            Lock bigs
            <span className="mt-0.5 block text-xs text-muted">Members can&apos;t change their own big. Admins and pledge eds still can.</span>
          </span>
        </label>
      </section>

      <section className={card}>
        <h2 className={heading}>Set anyone&apos;s big</h2>
        <div className="mt-4">
          <SetAnyBig busy={busy} run={run} onDone={load} />
        </div>
      </section>

      <section className={card}>
        <h2 className={heading}>Add a former member</h2>
        <p className="mt-1 text-sm text-muted">For someone who left before the app, so their littles stay connected.</p>
        <div className="mt-4">
          <AddFormer run={run} busy={busy} />
        </div>
      </section>
    </div>
  );

  return (
    <>
      <section className="bg-navy text-paper">
        <div className="mx-auto max-w-7xl px-5 pb-6 pt-5 sm:px-8 sm:pb-8 sm:pt-10">
          <p className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold-light sm:text-sm">Admin</p>
          <h1 className="mt-2 font-display text-xl uppercase tracking-[0.12em] sm:text-3xl">Bigs</h1>
        </div>
      </section>
      <section className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-5 py-8 sm:px-8">
        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        {body}
      </section>
    </>
  );
}

export default function Bigs() {
  return (
    <AdminWrapper>
      <BigsPage />
    </AdminWrapper>
  );
}
