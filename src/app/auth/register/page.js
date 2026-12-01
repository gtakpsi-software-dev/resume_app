"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { authAPI } from "@/lib/api";
import CodeFlow from "@/components/auth/CodeFlow";

export default function RegisterPage() {
  const router = useRouter();
  const { signUp } = useAuth();

  const finish = async (details) => {
    await signUp(details);
    router.replace("/");
  };

  return (
    <CodeFlow
      eyebrow="Brothers and pledges"
      title="Create account"
      intro="Use the personal email the chapter has on file for you. We'll send it a code to confirm it's yours."
      sendCode={authAPI.startSignup}
      finish={finish}
      submitLabel="Create account"
      busyLabel="Creating account..."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/auth/login" className="hit text-ink underline underline-offset-4">
            Sign in
          </Link>
        </>
      }
    />
  );
}
