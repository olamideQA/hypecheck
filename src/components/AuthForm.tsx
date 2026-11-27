"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthMode = "otp" | "password";
type PasswordFlow = "signin" | "signup";

export function AuthForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("otp");
  const [passwordFlow, setPasswordFlow] = useState<PasswordFlow>("signin");

  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);

  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSendOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: true,
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (otpError) {
        setError(otpError.message);
        return;
      }
      setOtpSent(true);
      setNotice(
        "Check your email — click the sign-in link or enter your 6-digit verification code below."
      );
    } catch {
      setError("Could not send login code. Verify configuration and connection.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otpCode.trim(),
        type: "email",
      });
      if (verifyError) {
        setError(verifyError.message);
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Failed to verify code. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordAuth(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (passwordFlow === "signin") {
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
        setNotice("Account created. Check your email to confirm your address before playing.");
      }
    } catch {
      setError("Authentication request failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#121722] p-5 sm:p-6">
      <div role="tablist" aria-label="Sign in method" className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-[#090c12] p-1">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "otp"}
          onClick={() => {
            setMode("otp");
            setError(null);
            setNotice(null);
          }}
          className={`min-h-[42px] rounded-lg text-sm font-semibold transition ${
            mode === "otp"
              ? "bg-sky-500 text-slate-950"
              : "text-slate-300 hover:text-white"
          }`}
        >
          Email Code
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "password"}
          onClick={() => {
            setMode("password");
            setError(null);
            setNotice(null);
          }}
          className={`min-h-[42px] rounded-lg text-sm font-semibold transition ${
            mode === "password"
              ? "bg-sky-500 text-slate-950"
              : "text-slate-300 hover:text-white"
          }`}
        >
          Password
        </button>
      </div>

      {mode === "otp" ? (
        !otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="otp-email" className="block text-sm font-medium text-slate-200">
                Email address
              </label>
              <input
                id="otp-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-[48px] w-full rounded-xl border border-white/15 bg-[#090c12] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-sky-500 px-5 text-sm font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
            >
              {loading ? "Sending email..." : "Send sign-in link or code"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="otp-token" className="block text-sm font-medium text-slate-200">
                Enter 6-digit code (or open the link) sent to {email}
              </label>
              <input
                id="otp-token"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="min-h-[48px] w-full rounded-xl border border-white/15 bg-[#090c12] px-3.5 text-center font-mono text-lg tracking-[0.4em] text-white placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-sky-500 px-5 text-sm font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify & Continue"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOtpSent(false);
                setOtpCode("");
                setNotice(null);
              }}
              className="w-full py-2 text-center text-xs font-medium text-slate-400 hover:text-white"
            >
              Use a different email
            </button>
          </form>
        )
      ) : (
        <form onSubmit={handlePasswordAuth} className="space-y-4">
          <div className="flex gap-3 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setPasswordFlow("signin")}
              className={
                passwordFlow === "signin"
                  ? "text-sky-400 underline underline-offset-4"
                  : "text-slate-400 hover:text-white"
              }
            >
              Existing account
            </button>
            <button
              type="button"
              onClick={() => setPasswordFlow("signup")}
              className={
                passwordFlow === "signup"
                  ? "text-sky-400 underline underline-offset-4"
                  : "text-slate-400 hover:text-white"
              }
            >
              Create account
            </button>
          </div>

          {passwordFlow === "signup" && (
            <div className="space-y-1.5">
              <label htmlFor="pw-display-name" className="block text-sm font-medium text-slate-200">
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
                placeholder="e.g. Striker10"
                className="min-h-[48px] w-full rounded-xl border border-white/15 bg-[#090c12] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="pw-email" className="block text-sm font-medium text-slate-200">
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
              className="min-h-[48px] w-full rounded-xl border border-white/15 bg-[#090c12] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pw-secret" className="block text-sm font-medium text-slate-200">
              Password
            </label>
            <input
              id="pw-secret"
              type="password"
              required
              minLength={8}
              autoComplete={passwordFlow === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="min-h-[48px] w-full rounded-xl border border-white/15 bg-[#090c12] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-sky-500 px-5 text-sm font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
          >
            {loading
              ? "Please wait..."
              : passwordFlow === "signin"
                ? "Sign in"
                : "Create account"}
          </button>
        </form>
      )}

      {notice && (
        <p role="status" className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200">
          {notice}
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-200">
          {error}
        </p>
      )}
    </div>
  );
}
