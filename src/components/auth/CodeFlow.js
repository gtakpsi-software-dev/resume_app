"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";

const DEFAULT_COOLDOWN = 60;

const message = (err, fallback) => err.response?.data?.message || err.message || fallback;

export default function CodeFlow({ eyebrow, title, intro, sendCode, finish, submitLabel, busyLabel, footer }) {
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const requestCode = async () => {
    setError("");
    setBusy(true);
    try {
      const { data } = await sendCode(email.trim());
      setSent(data.message);
      setCooldown(data.data?.resendAfter || DEFAULT_COOLDOWN);
      setStep("code");
    } catch (err) {
      setError(message(err, "Couldn't send a code. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const submitEmail = (e) => {
    e.preventDefault();
    requestCode();
  };

  const submitCode = async (e) => {
    e.preventDefault();
    if (password !== confirm) return setError("Passwords do not match.");
    if (password.length < 8) return setError("Password should be at least 8 characters.");
    setError("");
    setBusy(true);
    try {
      await finish({ email: email.trim(), code: code.trim(), password });
    } catch (err) {
      setError(message(err, "That didn't work. Try again."));
      setBusy(false);
    }
  };

  const restart = () => {
    setStep("email");
    setCooldown(0);
    setCode("");
    setError("");
    setSent("");
  };

  return (
    <div className="flex flex-1 items-center justify-center bg-navy px-5 py-16">
      <div className="w-full max-w-md rounded-[30px] border-t-4 border-gold bg-paper p-8 shadow-2xl sm:p-10">
        <p className="text-center text-xs uppercase tracking-[0.3em] text-gold-deep">{eyebrow}</p>
        <h1 className="mt-2 text-center font-display text-2xl uppercase tracking-[0.08em]">{title}</h1>
        <p className="mt-3 text-center text-sm text-muted">
          {step === "email" ? intro : <>Enter the 6-digit code sent to <span className="text-ink">{email.trim()}</span>.</>}
        </p>

        {step === "email" ? (
          <form onSubmit={submitEmail} className="mt-8 space-y-5">
            <Notice tone="error">{error}</Notice>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gatech.edu"
              />
            </div>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Sending..." : "Send code"}
            </Button>
          </form>
        ) : (
          <form onSubmit={submitCode} className="mt-8 space-y-5">
            <Notice tone="info">{sent}</Notice>
            <Notice tone="error">{error}</Notice>
            <div>
              <Label htmlFor="code">Code</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="tracking-[0.4em]"
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="password" hint="8+ characters">Password</Label>
                <Input id="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="confirmPassword">Confirm</Label>
                <Input id="confirmPassword" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </div>
            </div>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? busyLabel : submitLabel}
            </Button>
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={restart} className="hit text-muted underline underline-offset-4 hover:text-ink">
                Use a different email
              </button>
              <button
                type="button"
                onClick={requestCode}
                disabled={busy || cooldown > 0}
                className="hit text-ink underline underline-offset-4 disabled:text-muted disabled:no-underline"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
              </button>
            </div>
          </form>
        )}

        <p className="mt-8 text-center text-sm text-muted">{footer}</p>
      </div>
    </div>
  );
}
