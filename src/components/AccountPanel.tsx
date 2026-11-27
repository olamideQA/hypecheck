"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Profile } from "@/types/domain";

export function AccountPanel({
  profile,
  email,
}: {
  profile: Profile;
  email: string | null;
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName }),
      });
      const json = (await res.json()) as { error?: string; profile?: Profile };
      if (!res.ok) {
        setError(json.error ?? "Failed to update display name.");
        return;
      }
      setMessage("Display name updated.");
      router.refresh();
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/signout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="space-y-6">
      {profile.status === "banned" && (
        <div role="alert" className="rounded-xl border border-red-400/40 bg-red-500/15 p-4 text-sm text-red-100">
          Your account is currently suspended from competitive play. Contact support if
          you believe this is an error.
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-white/10 bg-[#121722] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Private Account
            </p>
            <p className="text-sm font-medium text-slate-200">
              {email ?? "Authenticated player"}
            </p>
          </div>
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-xs text-slate-300">
            ID: {profile.id.slice(0, 8)}
          </span>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="display-name" className="block text-sm font-medium text-slate-200">
            Public Leaderboard Name
          </label>
          <input
            id="display-name"
            type="text"
            required
            minLength={2}
            maxLength={32}
            disabled={profile.status !== "active"}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="min-h-[48px] w-full rounded-xl border border-white/15 bg-[#090c12] px-3.5 text-sm text-white focus:border-sky-400 focus:outline-none disabled:opacity-50"
          />
          <p className="text-xs text-slate-400">
            2–32 characters. Only your display name and battle scores appear publicly.
          </p>
        </div>

        {message && (
          <p role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving || profile.status !== "active"}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-sky-500 px-4 text-sm font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Display Name"}
          </button>
          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
          >
            {signingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </form>
    </div>
  );
}
