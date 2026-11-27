import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { brandConfig } from "@/config/brand";
import { getCurrentAuthUser } from "@/lib/auth";
import { sanitizeNextPath } from "@/lib/validation";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to record competitive trivia scores and track your battle rank.",
};

async function AuthGate({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next);

  let existing = null;
  try {
    existing = await getCurrentAuthUser();
  } catch {
    existing = null;
  }

  if (existing) {
    redirect(nextPath);
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-5">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Sign in to {brandConfig.appName}
        </h1>
        <p className="text-sm text-slate-300">
          An account keeps side locking, daily attempt limits, and rankings fair.
          Your email is never shown publicly.
        </p>
      </div>

      {params.error === "callback_failed" && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-200">
          Login link expired or could not be verified. Please request a fresh code.
        </p>
      )}

      <AuthForm nextPath={nextPath} />
    </div>
  );
}

export default function AuthPage(props: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-72 w-full max-w-md animate-pulse rounded-2xl bg-white/5" />
      }
    >
      <AuthGate searchParams={props.searchParams} />
    </Suspense>
  );
}
