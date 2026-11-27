"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { QuestionReviewStatus } from "@/types/domain";

interface AdminBattleSide {
  id: string;
  slot: 1 | 2;
  name: string;
  slug: string;
  accent_hex: string;
  badge_label: string;
}

interface AdminBattle {
  id: string;
  slug: string;
  title: string;
  category: "football" | "music";
  status: "draft" | "published" | "archived";
  battle_sides: AdminBattleSide[];
}

interface AdminQuestion {
  id: string;
  battleId: string;
  sideId: string;
  prompt: string;
  options: string[];
  correctOption: number;
  explanation: string | null;
  sourceReference: string;
  reviewStatus: QuestionReviewStatus;
  retiredReason: string | null;
}

interface AdminReport {
  id: string;
  reason: string;
  details: string;
  contact_email: string | null;
  status: "open" | "reviewing" | "resolved" | "dismissed";
  resolution_note: string | null;
  created_at: string;
}

interface AdminMetrics {
  eventCounts: Record<string, number>;
  totalAttempts: number;
  completedAttempts: number;
  completionRate: number;
  auditLogs: Array<{
    id: string;
    action: string;
    target_table: string;
    target_id: string;
    created_at: string;
  }>;
}

type AdminTab = "battles" | "questions" | "reports" | "metrics";

export function AdminConsole() {
  const [tab, setTab] = useState<AdminTab>("battles");
  const [battles, setBattles] = useState<AdminBattle[]>([]);
  const [questionCounts, setQuestionCounts] = useState<Record<string, Record<string, number>>>({});
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [selectedBattleId, setSelectedBattleId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Create battle form state
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newCategory, setNewCategory] = useState<"football" | "music">("football");
  const [side1Name, setSide1Name] = useState("");
  const [side1Badge, setSide1Badge] = useState("");
  const [side2Name, setSide2Name] = useState("");
  const [side2Badge, setSide2Badge] = useState("");

  // Add single question state
  const [qSideId, setQSideId] = useState("");
  const [qPrompt, setQPrompt] = useState("");
  const [qOpts, setQOpts] = useState<[string, string, string, string]>(["", "", "", ""]);
  const [qCorrect, setQCorrect] = useState(0);
  const [qExplanation, setQExplanation] = useState("");
  const [qSource, setQSource] = useState("");

  const fetchAllData = useCallback(async () => {
    const [bRes, rRes, mRes] = await Promise.all([
      fetch("/api/admin/battles"),
      fetch("/api/admin/reports"),
      fetch("/api/admin/metrics"),
    ]);
    if (!bRes.ok) {
      throw new Error("Failed to load battles.");
    }
    const bJson = (await bRes.json()) as {
      battles: AdminBattle[];
      questionCounts: Record<string, Record<string, number>>;
    };
    const rJson = rRes.ok
      ? ((await rRes.json()) as { reports: AdminReport[] })
      : { reports: [] };
    const mJson = mRes.ok ? ((await mRes.json()) as AdminMetrics) : null;
    return { bJson, rJson, mJson };
  }, []);

  const refreshAll = useCallback(async () => {
    setError(null);
    try {
      const { bJson, rJson, mJson } = await fetchAllData();
      setBattles(bJson.battles);
      setQuestionCounts(bJson.questionCounts);
      setReports(rJson.reports);
      if (mJson) setMetrics(mJson);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  }, [fetchAllData]);

  const loadQuestions = useCallback(async (battleId: string) => {
    if (!battleId) return;
    const res = await fetch(`/api/admin/questions?battleId=${encodeURIComponent(battleId)}`);
    if (res.ok) {
      const json = (await res.json()) as { questions: AdminQuestion[] };
      setQuestions(json.questions);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchAllData()
      .then(({ bJson, rJson, mJson }) => {
        if (!active) return;
        setBattles(bJson.battles);
        setQuestionCounts(bJson.questionCounts);
        if (bJson.battles[0]) {
          setSelectedBattleId((prev) => prev || bJson.battles[0]!.id);
          setQSideId((prev) => prev || bJson.battles[0]!.battle_sides[0]?.id || "");
        }
        setReports(rJson.reports);
        if (mJson) setMetrics(mJson);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load admin data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAllData]);

  useEffect(() => {
    if (!selectedBattleId) return;
    let active = true;
    fetch(`/api/admin/questions?battleId=${encodeURIComponent(selectedBattleId)}`)
      .then(async (res) => {
        if (!active || !res.ok) return;
        const json = (await res.json()) as { questions: AdminQuestion[] };
        if (active) setQuestions(json.questions);
      })
      .catch(() => {
        // Ignore transient aborted fetch on battle switch
      });
    return () => {
      active = false;
    };
  }, [selectedBattleId]);

  async function handleBattleStatus(battleId: string, status: "draft" | "published" | "archived") {
    setError(null);
    setStatusMsg(null);
    const res = await fetch(`/api/admin/battles/${battleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Status update failed.");
      return;
    }
    setStatusMsg(`Battle status updated to ${status}.`);
    await refreshAll();
  }

  async function handleCreateBattle(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    const res = await fetch("/api/admin/battles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle,
        slug: newSlug,
        category: newCategory,
        description: `${newTitle} fan trivia rivalry battle.`,
        rulesSummary:
          "5 questions per attempt, 10 points per correct answer, max 3 daily attempts, side locks on first attempt.",
        side1: {
          name: side1Name,
          slug: side1Name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
          accentHex: "#0EA5E9",
          badgeLabel: side1Badge,
        },
        side2: {
          name: side2Name,
          slug: side2Name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
          accentHex: "#F43F5E",
          badgeLabel: side2Badge,
        },
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Failed to create battle.");
      return;
    }
    setNewTitle("");
    setNewSlug("");
    setSide1Name("");
    setSide1Badge("");
    setSide2Name("");
    setSide2Badge("");
    setStatusMsg("Draft battle created.");
    await refreshAll();
  }

  async function handleCreateQuestion(e: FormEvent) {
    e.preventDefault();
    if (!selectedBattleId || !qSideId) return;
    setError(null);
    setStatusMsg(null);

    const res = await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        battleId: selectedBattleId,
        sideId: qSideId,
        questions: [
          {
            prompt: qPrompt,
            options: qOpts,
            correctOption: qCorrect,
            explanation: qExplanation,
            sourceReference: qSource,
            reviewStatus: "pending_review",
          },
        ],
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Failed to create question.");
      return;
    }
    setQPrompt("");
    setQOpts(["", "", "", ""]);
    setQExplanation("");
    setQSource("");
    setStatusMsg("Question added to pending_review queue.");
    await loadQuestions(selectedBattleId);
    await refreshAll();
  }

  async function handleQuestionTransition(
    questionId: string,
    reviewStatus: QuestionReviewStatus
  ) {
    setError(null);
    setStatusMsg(null);
    const retiredReason =
      reviewStatus === "retired"
        ? window.prompt("Reason for retiring this question:") ?? ""
        : undefined;
    if (reviewStatus === "retired" && retiredReason !== undefined && retiredReason.trim().length < 3) {
      return;
    }

    const res = await fetch(`/api/admin/questions/${questionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewStatus, retiredReason }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Failed to update question.");
      return;
    }
    setStatusMsg(`Question marked ${reviewStatus}.`);
    await loadQuestions(selectedBattleId);
    await refreshAll();
  }

  async function handleResolveReport(reportId: string, status: "resolved" | "dismissed") {
    const note = window.prompt("Enter resolution note:") ?? "";
    if (note.trim().length < 3) return;
    const res = await fetch("/api/admin/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: reportId, status, resolutionNote: note }),
    });
    if (res.ok) {
      setStatusMsg(`Report ${status}.`);
      await refreshAll();
    }
  }

  const activeBattle = battles.find((b) => b.id === selectedBattleId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 rounded-xl border border-white/10 bg-[#121722] p-1.5">
        {(["battles", "questions", "reports", "metrics"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`min-h-[40px] flex-1 rounded-lg px-3 text-sm font-semibold capitalize transition ${
              tab === t ? "bg-sky-500 text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {statusMsg && (
        <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-200">
          {statusMsg}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
          {error}
        </p>
      )}

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-white/5" />
      ) : tab === "battles" ? (
        <div className="space-y-6">
          <div className="space-y-3">
            {battles.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-[#121722] p-5 text-sm text-slate-400">
                No battles created yet. Create your first draft battle below or seed
                the editorial launch dataset.
              </p>
            ) : (
              battles.map((b) => (
                <div
                  key={b.id}
                  className="space-y-3 rounded-2xl border border-white/10 bg-[#121722] p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-slate-400">
                        {b.category} • /{b.slug}
                      </p>
                      <h2 className="text-lg font-bold text-white">{b.title}</h2>
                    </div>
                    <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold uppercase text-sky-300">
                      {b.status}
                    </span>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {b.battle_sides.map((s) => {
                      const counts = questionCounts[`${b.id}:${s.id}`] ?? {};
                      const publishedCount = counts.published ?? 0;
                      return (
                        <div
                          key={s.id}
                          className="rounded-xl border border-white/10 bg-[#090c12] p-3 text-xs"
                        >
                          <p className="font-semibold text-white">{s.name}</p>
                          <p className="mt-1 text-slate-400">
                            Published questions:{" "}
                            <span
                              className={
                                publishedCount >= 40
                                  ? "font-bold text-emerald-400"
                                  : "font-bold text-amber-400"
                              }
                            >
                              {publishedCount}/40
                            </span>
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleBattleStatus(b.id, "published")}
                      className="min-h-[40px] rounded-lg bg-emerald-500 px-3.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      Publish
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBattleStatus(b.id, "draft")}
                      className="min-h-[40px] rounded-lg border border-white/15 px-3.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
                    >
                      Unpublish (Draft)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBattleStatus(b.id, "archived")}
                      className="min-h-[40px] rounded-lg border border-white/15 px-3.5 text-xs font-semibold text-slate-400 hover:bg-white/10"
                    >
                      Archive
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleCreateBattle}
            className="space-y-4 rounded-2xl border border-white/10 bg-[#121722] p-5"
          >
            <h3 className="text-base font-semibold text-white">Create Draft Battle</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                required
                placeholder="Title (e.g. Wizkid vs Davido)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="min-h-[44px] rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
              />
              <input
                required
                placeholder="slug (e.g. wizkid-vs-davido)"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                className="min-h-[44px] rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as "football" | "music")}
                className="min-h-[44px] rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
              >
                <option value="football">Football</option>
                <option value="music">Music</option>
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                required
                placeholder="Side 1 Name"
                value={side1Name}
                onChange={(e) => setSide1Name(e.target.value)}
                className="min-h-[44px] rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
              />
              <input
                required
                placeholder="Side 1 Badge"
                value={side1Badge}
                onChange={(e) => setSide1Badge(e.target.value)}
                className="min-h-[44px] rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
              />
              <input
                required
                placeholder="Side 2 Name"
                value={side2Name}
                onChange={(e) => setSide2Name(e.target.value)}
                className="min-h-[44px] rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
              />
              <input
                required
                placeholder="Side 2 Badge"
                value={side2Badge}
                onChange={(e) => setSide2Badge(e.target.value)}
                className="min-h-[44px] rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-sky-500 px-5 text-sm font-bold text-slate-950 hover:bg-sky-400"
            >
              Create Battle
            </button>
          </form>
        </div>
      ) : tab === "questions" ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedBattleId}
              onChange={(e) => setSelectedBattleId(e.target.value)}
              className="min-h-[44px] rounded-lg border border-white/15 bg-[#121722] px-3 text-sm text-white"
            >
              {battles.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </div>

          {activeBattle && (
            <form
              onSubmit={handleCreateQuestion}
              className="space-y-3 rounded-2xl border border-white/10 bg-[#121722] p-5"
            >
              <h3 className="text-base font-semibold text-white">Add Reviewed Question</h3>
              <select
                value={qSideId}
                onChange={(e) => setQSideId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
              >
                {activeBattle.battle_sides.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Factual question prompt..."
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                {qOpts.map((opt, idx) => (
                  <input
                    key={idx}
                    required
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChange={(e) => {
                      const next = [...qOpts] as [string, string, string, string];
                      next[idx] = e.target.value;
                      setQOpts(next);
                    }}
                    className="min-h-[44px] rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
                  />
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <select
                  value={qCorrect}
                  onChange={(e) => setQCorrect(Number(e.target.value))}
                  className="min-h-[44px] rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
                >
                  <option value={0}>Correct: Option 1</option>
                  <option value={1}>Correct: Option 2</option>
                  <option value={2}>Correct: Option 3</option>
                  <option value={3}>Correct: Option 4</option>
                </select>
                <input
                  required
                  placeholder="Source citation (e.g. FIFA Official Archive)"
                  value={qSource}
                  onChange={(e) => setQSource(e.target.value)}
                  className="min-h-[44px] rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white sm:col-span-2"
                />
              </div>
              <input
                required
                placeholder="Brief factual explanation shown after answer..."
                value={qExplanation}
                onChange={(e) => setQExplanation(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#090c12] px-3 text-sm text-white"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-sky-500 px-5 text-sm font-bold text-slate-950 hover:bg-sky-400"
              >
                Submit for Review
              </button>
            </form>
          )}

          <div className="space-y-3">
            {questions.map((q) => (
              <div
                key={q.id}
                className="space-y-2 rounded-xl border border-white/10 bg-[#121722] p-4 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs font-semibold uppercase text-sky-300">
                    {q.reviewStatus}
                  </span>
                  <span className="text-xs text-slate-400">Source: {q.sourceReference}</span>
                </div>
                <p className="font-medium text-white">{q.prompt}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {q.reviewStatus !== "published" && (
                    <button
                      type="button"
                      onClick={() => handleQuestionTransition(q.id, "published")}
                      className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                    >
                      Approve & Publish
                    </button>
                  )}
                  {q.reviewStatus !== "retired" && (
                    <button
                      type="button"
                      onClick={() => handleQuestionTransition(q.id, "retired")}
                      className="rounded-lg border border-red-400/30 px-3 py-1.5 text-xs font-semibold text-red-300"
                    >
                      Retire
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : tab === "reports" ? (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-[#121722] p-5 text-sm text-slate-400">
              No reports in the moderation queue.
            </p>
          ) : (
            reports.map((r) => (
              <div
                key={r.id}
                className="space-y-2 rounded-xl border border-white/10 bg-[#121722] p-4 text-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">{r.reason}</span>
                  <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-xs uppercase text-amber-300">
                    {r.status}
                  </span>
                </div>
                <p className="text-slate-300">{r.details}</p>
                {r.contact_email && (
                  <p className="text-xs text-slate-400">Contact: {r.contact_email}</p>
                )}
                {r.status === "open" && (
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleResolveReport(r.id, "resolved")}
                      className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(r.id, "dismissed")}
                      className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-300"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#121722] p-4">
              <p className="text-xs text-slate-400">Total Attempts</p>
              <p className="mt-1 font-mono text-2xl font-bold text-white">
                {metrics?.totalAttempts ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121722] p-4">
              <p className="text-xs text-slate-400">Completed Attempts</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-400">
                {metrics?.completedAttempts ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#121722] p-4">
              <p className="text-xs text-slate-400">Completion Rate</p>
              <p className="mt-1 font-mono text-2xl font-bold text-sky-400">
                {metrics?.completionRate ?? 0}%
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#121722] p-5">
            <h3 className="mb-3 text-sm font-semibold text-white">Funnel Events</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(metrics?.eventCounts ?? {}).map(([event, count]) => (
                <div
                  key={event}
                  className="flex items-center justify-between rounded-lg bg-[#090c12] px-3 py-2 text-xs"
                >
                  <span className="font-mono text-slate-300">{event}</span>
                  <span className="font-mono font-bold text-white">{count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#121722] p-5">
            <h3 className="mb-3 text-sm font-semibold text-white">Audit Log</h3>
            <div className="space-y-2 text-xs">
              {(metrics?.auditLogs ?? []).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#090c12] px-3 py-2"
                >
                  <span className="font-mono text-sky-300">{log.action}</span>
                  <span className="text-slate-400">
                    {log.target_table}:{log.target_id.slice(0, 8)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
