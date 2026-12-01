"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { authAPI } from "@/lib/api";
import CodeFlow from "@/components/auth/CodeFlow";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { resetPassword } = useAuth();

  const finish = async (details) => {
    await resetPassword(details);
    router.replace("/");
  };

  return (
    <CodeFlow
      eyebrow="Brothers and pledges"
      title="Reset password"
      intro="Enter the email you signed up with. We'll send it a code so you can choose a new password."
      sendCode={authAPI.startReset}
      finish={finish}
      submitLabel="Set new password"
      busyLabel="Saving..."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/auth/login" className="hit text-ink underline underline-offset-4">
            Sign in
          </Link>
        </>
      }
    />
  );
}
