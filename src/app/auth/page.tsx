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
    <div className="mx-auto w-full max-w-md space-y-5 py-2">
      <div className="space-y-2 border-b-2 border-[#141414] pb-4">
        <span className="inline-block border border-[#141414] bg-[#FFFDF8] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#0369A1]">
          Competitor Credential
        </span>
        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414]">
          Sign in to {brandConfig.appName}
        </h1>
        <p className="text-sm leading-relaxed text-[#3F3A31]">
          Create a player pass in seconds to lock your side, record verified scores,
          and climb the standings. Your email stays strictly private.
        </p>
      </div>

      {params.error === "callback_failed" && (
        <p
          role="alert"
          className="border-2 border-[#B91C1C] bg-[#FEE2E2] px-4 py-3 text-sm font-medium text-[#7F1D1D]"
        >
          Login session link expired or could not be verified. Sign in directly with
          your email and password below.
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
        <div className="card-editorial mx-auto h-72 w-full max-w-md animate-pulse bg-[#EBE4D5]" />
      }
    >
      <AuthGate searchParams={props.searchParams} />
    </Suspense>
  );
}
