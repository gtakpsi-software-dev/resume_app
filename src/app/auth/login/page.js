"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import Button from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import Spinner from "@/components/ui/Spinner";

const sameOriginPath = (value) => {
  if (!value || typeof window === "undefined") return "/";
  try {
    const url = new URL(value, window.location.origin);
    const path = `${url.pathname}${url.search}${url.hash}`;
    return url.origin === window.location.origin && path.startsWith("/") && !path.startsWith("//") ? path : "/";
  } catch {
    return "/";
  }
};

const destination = (from, user) => (from.startsWith("/admin") && user?.role !== "admin" ? "/" : from);

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signIn, user } = useAuth();

  const from = sameOriginPath(searchParams.get("from"));

  useEffect(() => {
    if (user) {
      router.replace(destination(from, user));
    }
  }, [user, router, from]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      const signedIn = await signIn(email, password);
      router.replace(destination(from, signedIn));
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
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
          placeholder="you@gmail.com"
        />
      </div>
      <div>
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Link href="/auth/forgot-password" className="hit mt-2 inline-block text-xs text-muted underline underline-offset-4 hover:text-ink">
          Forgot password?
        </Link>
      </div>
      <Button type="submit" disabled={isLoading} className="w-full">
        {isLoading ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-navy px-5 py-16">
      <div className="w-full max-w-md rounded-[30px] bg-paper p-8 shadow-2xl sm:p-10">
        <p className="text-center text-xs uppercase tracking-[0.3em] text-muted">Brothers and pledges</p>
        <h1 className="mt-2 text-center font-display text-2xl uppercase tracking-[0.08em]">Sign in</h1>

        <Suspense fallback={<Spinner />}>
          <LoginForm />
        </Suspense>

        <p className="mt-8 text-center text-sm text-muted">
          New here?{" "}
          <Link href="/auth/register" className="hit text-ink underline underline-offset-4">
            Create your account
          </Link>
          <span className="mt-1 block text-xs">Use the personal email the chapter has on file for you.</span>
        </p>
      </div>
    </div>
  );
}
