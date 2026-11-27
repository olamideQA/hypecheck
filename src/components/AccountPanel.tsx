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
        <div
          role="alert"
          className="border-2 border-[#B91C1C] bg-[#FEE2E2] p-4 text-sm font-medium text-[#7F1D1D]"
        >
          Your account is currently suspended from competitive play. Contact support if
          you believe this is an error.
        </div>
      )}

      <form onSubmit={handleSave} className="card-editorial space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#141414] pb-3">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#575045]">
              Private Account
            </p>
            <p className="text-sm font-bold text-[#141414]">
              {email ?? "Authenticated player"}
            </p>
          </div>
          <span className="border border-[#141414] bg-[#EBE4D5] px-3 py-1 font-mono text-xs font-bold text-[#141414]">
            ID: {profile.id.slice(0, 8)}
          </span>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="display-name"
            className="block font-mono text-xs font-bold uppercase tracking-wider text-[#141414]"
          >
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
            className="min-h-[48px] w-full border-2 border-[#141414] bg-[#FFFDF8] px-3.5 text-sm text-[#141414] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1] disabled:opacity-50"
          />
          <p className="text-xs text-[#575045]">
            2–32 characters. Only your display name and battle scores appear publicly.
          </p>
        </div>

        {message && (
          <p
            role="status"
            className="border-2 border-[#15803D] bg-[#DCFCE7] px-3.5 py-2 text-sm font-medium text-[#14532D]"
          >
            {message}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="border-2 border-[#B91C1C] bg-[#FEE2E2] px-3.5 py-2 text-sm font-medium text-[#7F1D1D]"
          >
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving || profile.status !== "active"}
            className="btn-editorial-sm inline-flex min-h-[46px] flex-1 items-center justify-center bg-[#141414] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4] hover:bg-[#0369A1] disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Display Name"}
          </button>
          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="btn-editorial-sm inline-flex min-h-[46px] items-center justify-center bg-[#FFFDF8] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#141414] hover:bg-[#EBE4D5]"
          >
            {signingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </form>
    </div>
  );
}
