"use client";

import { useCallback, useEffect, useState } from "react";
import { alumniAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import Modal from "@/components/ui/Modal";
import Notice from "@/components/ui/Notice";

export const DURATIONS = [7, 14, 30, 90];

export const day = (date) => new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

const csvCell = (value) => {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const downloadCsv = (label, links) => {
  const origin = window.location.origin;
  const rows = [
    ["First Name", "Last Name", "Email", "Link"],
    ...links.map((l) => [l.firstName, l.lastName, l.email, `${origin}/alumni-update#${l.token}`]),
  ];
  const blob = new Blob([rows.map((row) => row.map(csvCell).join(",")).join("\r\n")], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${label.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "update-round"}-links.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return link.download;
};

const TEMPLATE = (closes) => `Subject: Update your info for the AKΨ alumni directory

Hi {{First Name}},

Epsilon Sigma is updating its alumni directory. Here's your personal link to check what the chapter has on file and fix anything that's out of date. It takes about two minutes:

{{Link}}

The link is just for you, so please don't forward it. It stops working on ${closes}.

Thanks,
[Your name], VP of Alumni Relations`;

function MailMergeHelp({ closes }) {
  return (
    <details className="rounded-2xl bg-mist px-4 py-3 text-sm text-ink-soft">
      <summary className="cursor-pointer text-ink">How to send the emails</summary>
      <ol className="mt-3 list-decimal space-y-2 pl-5">
        <li>Sign in to the chapter Gmail and open the CSV in Google Sheets (File, Import, Upload).</li>
        <li>
          Use a mail merge add-on such as YAMM or GMass, or Gmail&apos;s built-in mail merge if the account is on Google Workspace. Point it at
          the Email column.
        </li>
        <li>Paste the template below. {"{{First Name}}"} and {"{{Link}}"} fill in from the sheet, so every alum gets their own link.</li>
        <li>Send a test to yourself first and open the link to check it works.</li>
      </ol>
      <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-paper px-4 py-3 font-mono text-xs text-ink">{TEMPLATE(closes)}</pre>
    </details>
  );
}

function NewRoundForm({ onCreated }) {
  const [label, setLabel] = useState("");
  const [days, setDays] = useState(30);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await alumniAPI.createRound(label, days);
      const file = downloadCsv(label, data.data.links);
      onCreated({ round: data.data.round, count: data.data.links.length, file });
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't make the links.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={create} className="space-y-5 p-6">
      <Notice tone="error">{error}</Notice>
      <p className="text-sm text-ink-soft">
        Makes a personal link for every alum with an email in the directory and downloads them as a spreadsheet for a mail merge.
        Each link opens the update form already filled in with that alum&apos;s info.
      </p>
      <div>
        <Label htmlFor="roundLabel" hint="Only editors see this">Name</Label>
        <Input id="roundLabel" required autoFocus maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Spring 2027 check-in" />
      </div>
      <div>
        <p className="mb-1.5 text-sm text-ink-soft">Links stay open for</p>
        <div className="grid grid-cols-4 gap-2">
          {DURATIONS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`rounded-full border py-2 text-sm transition-colors ${days === d ? "border-navy bg-navy text-paper" : "border-line text-ink-soft hover:border-navy"}`}
            >
              {d} days
            </button>
          ))}
        </div>
      </div>
      <Button type="submit" disabled={busy || !label.trim()} className="w-full">{busy ? "Making links..." : "Make links and download"}</Button>
    </form>
  );
}

function RoundReady({ created, onDone }) {
  const closes = day(created.round.expiresAt);
  return (
    <div className="space-y-5 p-6">
      <Notice tone="success">
        Downloaded {created.file} with {created.count.toLocaleString()} personal {created.count === 1 ? "link" : "links"}.
      </Notice>
      <p className="text-sm text-ink-soft">
        Keep that file somewhere safe. The links are only in it: the site stores a scrambled copy it can check but can&apos;t show
        again. If you lose the file, close this batch and make new links.
      </p>
      <MailMergeHelp closes={closes} />
      <Button onClick={onDone} className="w-full">Done</Button>
    </div>
  );
}

export function NewRoundModal({ open, onClose, onCreated }) {
  const [created, setCreated] = useState(null);

  const close = () => {
    setCreated(null);
    onClose();
  };

  return (
    <Modal open={open} onClose={close} title={created ? "Personal links ready" : "New personal links"}>
      {created ? (
        <RoundReady created={created} onDone={close} />
      ) : (
        <NewRoundForm
          onCreated={(result) => {
            setCreated(result);
            onCreated();
          }}
        />
      )}
    </Modal>
  );
}

const STATUS = {
  open: { label: "Open", className: "border-transparent bg-success/10 text-success" },
  expired: { label: "Expired", className: "border-line bg-mist text-muted" },
  closed: { label: "Closed", className: "border-transparent bg-danger/10 text-danger" },
};

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

function RoundRow({ round, busy, onClose }) {
  const [confirming, setConfirming] = useState(false);
  const status = STATUS[round.status];
  const stats = [plural(round.links, "link"), `${round.opened.toLocaleString()} opened`, plural(round.responses, "response")];
  if (round.pending) stats.push(`${round.pending} new`);

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="break-words text-ink">{round.label}</p>
        <p className="text-sm text-muted">
          {round.status === "open" ? `Open until ${day(round.expiresAt)}` : `Started ${day(round.createdAt)}`}
          {round.createdByName && ` by ${round.createdByName}`} · {stats.join(" · ")}
        </p>
      </div>
      <span className={`rounded-full border px-3 py-1 text-xs ${status.className}`}>{status.label}</span>
      {round.status === "open" &&
        (confirming ? (
          <span className="flex items-center gap-3 text-sm">
            <Button variant="danger" size="sm" disabled={busy} onClick={() => onClose(round.id)}>
              Close {plural(round.links, "link")}
            </Button>
            <button type="button" onClick={() => setConfirming(false)} className="text-muted hover:text-ink">Cancel</button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="hit text-sm text-muted underline underline-offset-4 hover:text-danger">
            Close links
          </button>
        ))}
    </li>
  );
}

export default function UpdateRounds({ onChanged }) {
  const [rounds, setRounds] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await alumniAPI.rounds();
      setRounds(data.data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't load personal links.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const close = async (id) => {
    setBusy(id);
    try {
      await alumniAPI.closeRound(id);
      await load();
      onChanged();
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't close those links.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-sm uppercase tracking-[0.2em] text-ink">Personal links</h2>
          <p className="mt-1 text-sm text-muted">
            One prefilled link per alum, sent by mail merge from the chapter Gmail. Responses are already matched to the right alum.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setStarting(true)}>Make personal links</Button>
      </div>
      <Notice tone="error">{error}</Notice>
      {rounds?.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-[30px] border border-line bg-paper">
          {rounds.map((round) => (
            <RoundRow key={round.id} round={round} busy={busy === round.id} onClose={close} />
          ))}
        </ul>
      )}
      {rounds?.length === 0 && (
        <p className="rounded-[30px] border border-dashed border-line bg-paper px-6 py-8 text-center text-sm text-muted">
          No personal links yet. Make a batch to mail-merge every alum their own link.
        </p>
      )}
      <NewRoundModal
        open={starting}
        onClose={() => setStarting(false)}
        onCreated={() => {
          load();
          onChanged();
        }}
      />
    </section>
  );
}
