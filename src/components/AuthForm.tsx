"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthMode = "otp" | "password";
type PasswordFlow = "signin" | "signup";

export function AuthForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("password");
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
        setNotice("Account created. You can sign in right away with your password.");
      }
    } catch {
      setError("Authentication request failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card-editorial overflow-hidden">
      <div className="flex items-center justify-between border-b-2 border-[#141414] bg-[#141414] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4]">
        <span>Player Pass</span>
        <span className="text-[#FDE68A]">Instant Access</span>
      </div>

      <div className="p-5 sm:p-6">
        <div
          role="tablist"
          aria-label="Sign in method"
          className="mb-5 grid grid-cols-2 border-2 border-[#141414] bg-[#EBE4D5] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "password"}
            onClick={() => {
              setMode("password");
              setError(null);
              setNotice(null);
            }}
            className={`min-h-[42px] font-mono text-xs font-bold uppercase tracking-wider transition ${
              mode === "password"
                ? "bg-[#141414] text-[#F4EFE4]"
                : "text-[#575045] hover:text-[#141414]"
            }`}
          >
            Password
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "otp"}
            onClick={() => {
              setMode("otp");
              setError(null);
              setNotice(null);
            }}
            className={`min-h-[42px] font-mono text-xs font-bold uppercase tracking-wider transition ${
              mode === "otp"
                ? "bg-[#141414] text-[#F4EFE4]"
                : "text-[#575045] hover:text-[#141414]"
            }`}
          >
            Email Code
          </button>
        </div>

        {mode === "otp" ? (
          !otpSent ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="otp-email"
                  className="block font-mono text-xs font-bold uppercase tracking-wider text-[#141414]"
                >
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
                  className="min-h-[48px] w-full border-2 border-[#141414] bg-[#FFFDF8] px-3.5 text-sm text-[#141414] placeholder:text-[#8C8375] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="btn-editorial-sm inline-flex min-h-[48px] w-full items-center justify-center bg-[#141414] px-5 font-mono text-xs font-bold uppercase tracking-widest text-[#F4EFE4] hover:bg-[#0369A1] disabled:opacity-60"
              >
                {loading ? "Sending email..." : "Send sign-in link or code"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="otp-token"
                  className="block font-mono text-xs font-bold uppercase tracking-wider text-[#141414]"
                >
                  6-digit code sent to {email}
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
                  className="min-h-[48px] w-full border-2 border-[#141414] bg-[#FFFDF8] px-3.5 text-center font-mono text-lg tracking-[0.4em] text-[#141414] placeholder:text-[#8C8375] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="btn-editorial-sm inline-flex min-h-[48px] w-full items-center justify-center bg-[#141414] px-5 font-mono text-xs font-bold uppercase tracking-widest text-[#F4EFE4] hover:bg-[#0369A1] disabled:opacity-60"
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
                className="w-full py-2 text-center font-mono text-xs font-semibold uppercase text-[#575045] underline hover:text-[#141414]"
              >
                Use a different email
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handlePasswordAuth} className="space-y-4">
            <div className="flex gap-2 border-b border-[#141414]/20 pb-3">
              <button
                type="button"
                onClick={() => setPasswordFlow("signin")}
                className={`border px-3 py-1.5 font-mono text-xs font-bold uppercase transition ${
                  passwordFlow === "signin"
                    ? "border-[#141414] bg-[#141414] text-[#F4EFE4]"
                    : "border-[#141414]/30 bg-transparent text-[#575045] hover:border-[#141414] hover:text-[#141414]"
                }`}
              >
                Existing account
              </button>
              <button
                type="button"
                onClick={() => setPasswordFlow("signup")}
                className={`border px-3 py-1.5 font-mono text-xs font-bold uppercase transition ${
                  passwordFlow === "signup"
                    ? "border-[#141414] bg-[#141414] text-[#F4EFE4]"
                    : "border-[#141414]/30 bg-transparent text-[#575045] hover:border-[#141414] hover:text-[#141414]"
                }`}
              >
                Create account
              </button>
            </div>

            {passwordFlow === "signup" && (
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
                  placeholder="e.g. Striker10 or StarboyFan"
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
                autoComplete={passwordFlow === "signin" ? "current-password" : "new-password"}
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
                : passwordFlow === "signin"
                  ? "Sign in & Enter ->"
                  : "Issue Pass & Compete ->"}
            </button>
          </form>
        )}

        {notice && (
          <p
            role="status"
            className="mt-4 border-2 border-[#15803D] bg-[#DCFCE7] px-3.5 py-2.5 text-sm font-medium text-[#14532D]"
          >
            {notice}
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-4 border-2 border-[#B91C1C] bg-[#FEE2E2] px-3.5 py-2.5 text-sm font-medium text-[#7F1D1D]"
          >
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
