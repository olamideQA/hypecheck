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
      <div className="card-editorial border-[#15803D] bg-[#DCFCE7] p-6 text-sm text-[#14532D]">
        <p className="font-editorial text-lg font-bold">Report received</p>
        <p className="mt-1">
          Reference ID: <code className="font-mono font-bold">{submittedId}</code>. Our team
          reviews question corrections, abuse reports, and rights notices promptly.
        </p>
        <button
          type="button"
          onClick={() => setSubmittedId(null)}
          className="btn-editorial-sm mt-4 inline-flex min-h-[44px] items-center bg-[#FFFDF8] px-4 font-mono text-xs font-bold uppercase text-[#141414]"
        >
          Submit another report
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="card-editorial space-y-4 p-5 sm:p-6">
      <div className="space-y-1.5">
        <label
          htmlFor="report-reason"
          className="block font-mono text-xs font-bold uppercase tracking-wider text-[#141414]"
        >
          Category
        </label>
        <select
          id="report-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="min-h-[46px] w-full border-2 border-[#141414] bg-[#FFFDF8] px-3 text-sm text-[#141414] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]"
        >
          {REPORT_REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="report-email"
          className="block font-mono text-xs font-bold uppercase tracking-wider text-[#141414]"
        >
          Contact email (required if not signed in)
        </label>
        <input
          id="report-email"
          type="email"
          value={contactEmail}
          onChange={(e) => setContactEmail(e.target.value)}
          placeholder="you@example.com"
          className="min-h-[46px] w-full border-2 border-[#141414] bg-[#FFFDF8] px-3 text-sm text-[#141414] placeholder:text-[#8C8375] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="report-details"
          className="block font-mono text-xs font-bold uppercase tracking-wider text-[#141414]"
        >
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
          className="w-full border-2 border-[#141414] bg-[#FFFDF8] p-3 text-sm text-[#141414] placeholder:text-[#8C8375] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]"
        />
      </div>

      {error && (
        <p
          role="alert"
          className="border-2 border-[#B91C1C] bg-[#FEE2E2] px-3.5 py-2 text-sm font-medium text-[#7F1D1D]"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="btn-editorial-sm inline-flex min-h-[48px] w-full items-center justify-center bg-[#141414] px-5 font-mono text-xs font-bold uppercase tracking-widest text-[#F4EFE4] hover:bg-[#0369A1] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Submitting..." : "Submit Report ->"}
      </button>
    </form>
  );
}
