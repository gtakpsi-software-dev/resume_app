"use client";

import { useCallback, useEffect, useState } from "react";
import { alumniAPI } from "@/lib/api";
import Button from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import Modal from "@/components/ui/Modal";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";
import UpdateRounds, { DURATIONS, day } from "./UpdateRounds";

const responses = (link) => {
  const total = `${link.submissions} ${link.submissions === 1 ? "response" : "responses"}`;
  return link.pending ? `${total}, ${link.pending} new` : total;
};

function NewLinkForm({ onCreated }) {
  const [label, setLabel] = useState("");
  const [days, setDays] = useState(30);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await alumniAPI.createLink(label, days);
      onCreated(`${window.location.origin}/alumni-update#${data.data.token}`);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't create the link.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={create} className="space-y-5 p-6">
      <Notice tone="error">{error}</Notice>
      <div>
        <Label htmlFor="linkLabel" hint="Only editors see this">Name</Label>
        <Input id="linkLabel" required autoFocus maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Spring 2027 grads" />
      </div>
      <div>
        <p className="mb-1.5 text-sm text-ink-soft">Stays open for</p>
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
      <Button type="submit" disabled={busy || !label.trim()} className="w-full">{busy ? "Creating..." : "Create link"}</Button>
    </form>
  );
}

function CreatedLink({ url, onDone }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
      window.getSelection()?.selectAllChildren(document.getElementById("freshLink"));
    }
  };

  return (
    <div className="space-y-5 p-6">
      <p className="text-sm text-ink-soft">
        Send this to alumni. Copy it now: for security it&apos;s only shown once, but you can always make another.
      </p>
      <p id="freshLink" className="break-all rounded-2xl bg-mist px-4 py-3 font-mono text-xs text-ink">{url}</p>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={onDone}>Done</Button>
        <Button onClick={copy}>{copied ? "Copied" : "Copy link"}</Button>
      </div>
    </div>
  );
}

export function NewLinkModal({ open, onClose, onCreated }) {
  const [url, setUrl] = useState("");

  const close = () => {
    setUrl("");
    onClose();
  };

  return (
    <Modal open={open} onClose={close} title={url ? "Shared link ready" : "New shared link"}>
      {url ? (
        <CreatedLink url={url} onDone={close} />
      ) : (
        <NewLinkForm
          onCreated={(created) => {
            setUrl(created);
            onCreated();
          }}
        />
      )}
    </Modal>
  );
}

const STATUS = {
  active: { label: "Open", className: "border-transparent bg-success/10 text-success" },
  expired: { label: "Expired", className: "border-line bg-mist text-muted" },
  revoked: { label: "Closed", className: "border-transparent bg-danger/10 text-danger" },
};

function LinkRow({ link, busy, onClose, onRejectPending }) {
  const [confirming, setConfirming] = useState(false);
  const status = STATUS[link.status];

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="break-words text-ink">{link.label}</p>
        <p className="text-sm text-muted">
          {link.status === "active" ? `Open until ${day(link.expiresAt)}` : `Made ${day(link.createdAt)}`}
          {link.createdByName && ` by ${link.createdByName}`} · {responses(link)}
        </p>
      </div>
      <span className={`rounded-full border px-3 py-1 text-xs ${status.className}`}>{status.label}</span>
      {link.pending > 0 &&
        (confirming ? (
          <span className="flex items-center gap-3 text-sm">
            <Button variant="danger" size="sm" disabled={busy} onClick={() => onRejectPending(link.id)}>
              Reject {link.pending}
            </Button>
            <button type="button" onClick={() => setConfirming(false)} className="text-muted hover:text-ink">Cancel</button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="hit text-sm text-muted underline underline-offset-4 hover:text-danger">
            Reject {link.pending} waiting
          </button>
        ))}
      {link.status === "active" && (
        <button
          type="button"
          onClick={() => onClose(link.id)}
          disabled={busy}
          className="hit text-sm text-muted underline underline-offset-4 hover:text-danger disabled:opacity-50"
        >
          Close link
        </button>
      )}
    </li>
  );
}

export default function UpdateLinks({ onChanged }) {
  const [links, setLinks] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await alumniAPI.links();
      setLinks(data.data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't load links.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (id, action, failure) => {
    setBusy(id);
    try {
      await action();
      await load();
      onChanged();
    } catch (err) {
      setError(err.response?.data?.message || failure);
    } finally {
      setBusy(null);
    }
  };

  const close = (id) => run(id, () => alumniAPI.revokeLink(id), "Couldn't close the link.");
  const rejectPending = (id) => run(id, () => alumniAPI.rejectLinkPending(id), "Couldn't reject those responses.");

  let shared;
  if (!links) shared = error ? <Notice tone="error">{error}</Notice> : <Spinner />;
  else if (!links.length) {
    shared = <p className="rounded-[30px] border border-dashed border-line bg-paper px-6 py-8 text-center text-sm text-muted">No shared links yet. Use New shared link to make one.</p>;
  } else {
    shared = (
      <>
        <Notice tone="error">{error}</Notice>
        <ul className="divide-y divide-line overflow-hidden rounded-[30px] border border-line bg-paper">
          {links.map((link) => (
            <LinkRow key={link.id} link={link} busy={busy === link.id} onClose={close} onRejectPending={rejectPending} />
          ))}
        </ul>
      </>
    );
  }

  return (
    <div className="space-y-10">
      <UpdateRounds onChanged={onChanged} />
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-sm uppercase tracking-[0.2em] text-ink">Shared links</h2>
          <p className="mt-1 text-sm text-muted">
            One link anyone can use, for a group chat or newsletter. Alumni type their own info, and you match each response to an
            alum when you review it.
          </p>
        </div>
        {shared}
      </section>
      <p className="text-xs text-muted">Closing a shared link or a batch of personal links stops them working right away. Rejected responses are deleted after 90 days.</p>
    </div>
  );
}
