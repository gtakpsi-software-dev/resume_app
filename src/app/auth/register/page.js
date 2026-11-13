"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import Button from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";

const initialForm = {
  email: "",
  password: "",
  confirmPassword: "",
  accessCode: "",
};

export default function RegisterPage() {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { signUp } = useAuth();

  const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const validate = () => {
    if (form.password !== form.confirmPassword) return "Passwords do not match";
    if (form.password.length < 8) return "Password should be at least 8 characters";
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problem = validate();
    setError(problem);
    if (problem) return;

    setIsLoading(true);
    try {
      await signUp({ email: form.email, password: form.password, accessCode: form.accessCode });
      router.replace("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center bg-ink px-5 py-16">
      <div className="w-full max-w-md rounded-[30px] bg-paper p-8 sm:p-10">
        <p className="text-center text-xs uppercase tracking-[0.3em] text-muted">Brothers and pledges</p>
        <h1 className="mt-2 text-center font-display text-2xl uppercase tracking-[0.08em]">Create account</h1>
        <p className="mt-3 text-center text-sm text-muted">Use the email the chapter has on its roster.</p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <Notice tone="error">{error}</Notice>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" required value={form.email} onChange={update("email")} placeholder="you@gatech.edu" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="password" hint="8+ characters">Password</Label>
              <Input id="password" type="password" autoComplete="new-password" required value={form.password} onChange={update("password")} />
            </div>
            <div>
              <Label htmlFor="confirmPassword">Confirm</Label>
              <Input id="confirmPassword" type="password" autoComplete="new-password" required value={form.confirmPassword} onChange={update("confirmPassword")} />
            </div>
          </div>
          <div>
            <Label htmlFor="accessCode" hint="Ask a chapter officer">Access code</Label>
            <Input id="accessCode" required value={form.accessCode} onChange={update("accessCode")} />
          </div>
          <Button type="submit" disabled={isLoading} className="w-full">
            {isLoading ? "Creating account..." : "Create account"}
          </Button>
        </form>

        <p className="mt-8 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link href="/auth/login" className="text-ink underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
