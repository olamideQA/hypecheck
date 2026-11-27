"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type PasswordFlow = "signin" | "signup";

export function AuthForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [flow, setFlow] = useState<PasswordFlow>("signin");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (flow === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        router.push(nextPath);
        router.refresh();
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { display_name: displayName.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (signUpError) {
        setError(signUpError.message);
        return;
      }
      if (data.session) {
        router.push(nextPath);
        router.refresh();
      } else {
        setNotice("Account created. Switch to Sign in to access your pass.");
        setFlow("signin");
      }
    } catch {
      setError("Authentication request failed. Please verify your connection and retry.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card-editorial overflow-hidden">
      <div className="flex items-center justify-between border-b-2 border-[#141414] bg-[#141414] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4]">
        <span>Player Pass</span>
        <span className="text-[#FDE68A]">Instant Entry</span>
      </div>

      <div className="p-5 sm:p-6">
        <div
          role="tablist"
          aria-label="Account action"
          className="mb-5 grid grid-cols-2 border-2 border-[#141414] bg-[#EBE4D5] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={flow === "signin"}
            onClick={() => {
              setFlow("signin");
              setError(null);
              setNotice(null);
            }}
            className={`min-h-[42px] font-mono text-xs font-bold uppercase tracking-wider transition ${
              flow === "signin"
                ? "bg-[#141414] text-[#F4EFE4]"
                : "text-[#575045] hover:text-[#141414]"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={flow === "signup"}
            onClick={() => {
              setFlow("signup");
              setError(null);
              setNotice(null);
            }}
            className={`min-h-[42px] font-mono text-xs font-bold uppercase tracking-wider transition ${
              flow === "signup"
                ? "bg-[#141414] text-[#F4EFE4]"
                : "text-[#575045] hover:text-[#141414]"
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {flow === "signup" && (
            <div className="space-y-1.5">
              <label
                htmlFor="pw-display-name"
                className="block font-mono text-xs font-bold uppercase tracking-wider text-[#141414]"
              >
                Public display name
              </label>
              <input
                id="pw-display-name"
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. StarboyFan or Striker10"
                className="min-h-[48px] w-full border-2 border-[#141414] bg-[#FFFDF8] px-3.5 text-sm text-[#141414] placeholder:text-[#8C8375] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="pw-email"
              className="block font-mono text-xs font-bold uppercase tracking-wider text-[#141414]"
            >
              Email address
            </label>
            <input
              id="pw-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="min-h-[48px] w-full border-2 border-[#141414] bg-[#FFFDF8] px-3.5 text-sm text-[#141414] placeholder:text-[#8C8375] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="pw-secret"
              className="block font-mono text-xs font-bold uppercase tracking-wider text-[#141414]"
            >
              Password
            </label>
            <input
              id="pw-secret"
              type="password"
              required
              minLength={8}
              autoComplete={flow === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="min-h-[48px] w-full border-2 border-[#141414] bg-[#FFFDF8] px-3.5 text-sm text-[#141414] placeholder:text-[#8C8375] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-editorial-sm inline-flex min-h-[50px] w-full items-center justify-center bg-[#0369A1] px-5 font-mono text-xs font-bold uppercase tracking-widest text-[#FFFDF8] hover:bg-[#141414] disabled:opacity-60"
          >
            {loading
              ? "Please wait..."
              : flow === "signin"
                ? "Sign in & Enter ->"
                : "Issue Pass & Compete ->"}
          </button>
        </form>

        <p className="mt-4 border-t border-[#141414]/15 pt-3 font-mono text-[11px] text-[#575045]">
          No email confirmation wait — new accounts enter the arena immediately.
        </p>

        {notice && (
          <p
            role="status"
            className="mt-3 border-2 border-[#15803D] bg-[#DCFCE7] px-3.5 py-2.5 text-sm font-medium text-[#14532D]"
          >
            {notice}
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-3 border-2 border-[#B91C1C] bg-[#FEE2E2] px-3.5 py-2.5 text-sm font-medium text-[#7F1D1D]"
          >
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
