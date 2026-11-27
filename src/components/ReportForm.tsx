"use client";

import { useState, type FormEvent } from "react";

const REPORT_REASONS = [
  "Incorrect or outdated trivia question",
  "Offensive or abusive display name",
  "Copyright / image rights notice",
  "Bug or scoring issue",
  "Other",
] as const;

export function ReportForm() {
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason,
          details,
          contactEmail: contactEmail.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to submit report.");
        return;
      }
      setSubmittedId(json.id ?? "recorded");
      setDetails("");
    } catch {
      setError("Network error while sending report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedId) {
    return (
      <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-5 text-sm text-emerald-200">
        <p className="font-semibold">Report received</p>
        <p className="mt-1 text-emerald-100/80">
          Reference ID: <code className="font-mono">{submittedId}</code>. Our team
          reviews question corrections, abuse reports, and rights notices promptly.
        </p>
        <button
          type="button"
          onClick={() => setSubmittedId(null)}
          className="mt-4 inline-flex min-h-[44px] items-center rounded-lg border border-emerald-400/40 px-4 text-sm font-medium text-emerald-100 hover:bg-emerald-500/20"
        >
          Submit another report
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-white/10 bg-[#121722] p-5"
    >
      <div className="space-y-1.5">
        <label htmlFor="report-reason" className="block text-sm font-medium text-slate-200">
          Category
        </label>
        <select
          id="report-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white focus:border-sky-400 focus:outline-none"
        >
          {REPORT_REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="report-email" className="block text-sm font-medium text-slate-200">
          Contact email (required if not signed in)
        </label>
        <input
          id="report-email"
          type="email"
          value={contactEmail}
          onChange={(e) => setContactEmail(e.target.value)}
          placeholder="you@example.com"
          className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="report-details" className="block text-sm font-medium text-slate-200">
          Details
        </label>
        <textarea
          id="report-details"
          required
          minLength={10}
          maxLength={2000}
          rows={5}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Include the battle link, question prompt, or rights-holder claim details..."
          className="w-full rounded-lg border border-white/15 bg-[#090c12] p-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-sky-500 px-5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Submitting..." : "Submit Report"}
      </button>
    </form>
  );
}
