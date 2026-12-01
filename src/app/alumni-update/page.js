"use client";

import { useEffect, useState } from "react";
import { publicAPI } from "@/lib/api";
import AlumniFields, { BLANK_ALUM, toForm, toPayload } from "@/components/alumni/AlumniFields";
import Button from "@/components/ui/Button";
import { Label, Textarea } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

const INVALID = "This link has expired or isn't valid. Ask the VP of Alumni Relations for a new one.";

function Shell({ children }) {
  return (
    <div className="flex flex-1 justify-center bg-navy px-5 py-12 sm:py-16">
      <div className="h-fit w-full max-w-2xl rounded-[30px] bg-paper p-6 sm:p-10">{children}</div>
    </div>
  );
}

export default function AlumniUpdatePage() {
  const [token, setToken] = useState("");
  const [link, setLink] = useState(null);
  const [basedOn, setBasedOn] = useState(null);
  const [state, setState] = useState("checking");
  const [form, setForm] = useState({ ...BLANK_ALUM, message: "", hp_7c2: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const code = window.location.hash.slice(1);
    setToken(code);
    if (!code) return setState("invalid");
    publicAPI
      .checkLink(code)
      .then(({ data }) => {
        setLink(data.data);
        if (data.data.prefill) {
          setForm((prev) => ({ ...prev, ...toForm(data.data.prefill) }));
          setBasedOn(data.data.prefill);
        }
        setState("form");
      })
      .catch((err) => {
        if (err.response?.status === 404) return setState("invalid");
        setError(err.response?.data?.message || "Couldn't reach the chapter's site. Try again in a few minutes.");
        setState("unavailable");
      });
  }, []);

  const update = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { message, hp_7c2, status: _status, ...fields } = form;
    try {
      await publicAPI.submitUpdate(token, { ...toPayload(fields), message, hp_7c2, ...(basedOn && { basedOn }) });
      setState("done");
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't send your update. Try again.");
      setBusy(false);
    }
  };

  if (state === "checking") return <Shell><Spinner /></Shell>;

  if (state === "invalid" || state === "unavailable") {
    return (
      <Shell>
        <h1 className="text-center font-display text-2xl uppercase tracking-[0.08em]">
          {state === "invalid" ? "Link not valid" : "Something went wrong"}
        </h1>
        <p className="mt-4 text-center text-muted">{state === "invalid" ? INVALID : error}</p>
      </Shell>
    );
  }

  if (state === "done") {
    return (
      <Shell>
        <p className="text-center text-xs uppercase tracking-[0.3em] text-muted">Epsilon Sigma alumni</p>
        <h1 className="mt-2 text-center font-display text-2xl uppercase tracking-[0.08em]">Thank you</h1>
        <p className="mx-auto mt-4 max-w-md text-center text-muted">
          Your update was sent to the VP of Alumni Relations. It shows up in the directory once they review it.
        </p>
      </Shell>
    );
  }

  return (
    <Shell>
      <h1 className="font-display text-2xl uppercase tracking-[0.08em]">Alumni update</h1>
      <p className="mt-3 text-muted">
        {link.prefill
          ? "Here's what the chapter has on file for you. Change anything that's out of date, fill in what's missing, and send it."
          : "Keep your details current in the chapter's alumni directory. Fill in what you'd like to share and leave the rest blank."}{" "}
        The VP of Alumni Relations reviews every update, and only signed-in brothers and pledges can see the directory.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-8">
        <Notice tone="error">{error}</Notice>
        <AlumniFields form={form} update={update} industries={link.industries} requireEmail={!link.prefill} />

        <div>
          <Label htmlFor="message" hint="Optional">Anything else the chapter should know?</Label>
          <Textarea id="message" rows={3} maxLength={1000} value={form.message} onChange={update("message")} />
        </div>

        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="hp_7c2">Leave this empty</label>
          <input id="hp_7c2" name="hp_7c2" tabIndex={-1} autoComplete="off" value={form.hp_7c2} onChange={update("hp_7c2")} />
        </div>

        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Sending..." : "Send update"}
        </Button>
      </form>
    </Shell>
  );
}
