"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BATTLE_CATEGORIES, type BattleCategory, type QuestionReviewStatus } from "@/types/domain";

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
  category: BattleCategory;
  status: "draft" | "published" | "archived";
  battle_tier?: "flagship" | "community";
  visibility?: "public" | "unlisted";
  question_scope?: "side_specific" | "shared";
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

interface AdminUserRow {
  id: string;
  displayName: string;
  role: "user" | "admin";
  status: "active" | "banned";
  isTestAccount: boolean;
  createdAt: string;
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

type AdminTab = "battles" | "questions" | "reports" | "users" | "metrics";

const INPUT_CLASS =
  "min-h-[44px] border-2 border-[#141414] bg-[#FFFDF8] px-3 text-sm text-[#141414] placeholder:text-[#8C8375] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]";

export function AdminConsole() {
  const [tab, setTab] = useState<AdminTab>("battles");
  const [battles, setBattles] = useState<AdminBattle[]>([]);
  const [questionCounts, setQuestionCounts] = useState<Record<string, Record<string, number>>>({});
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [selectedBattleId, setSelectedBattleId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newCategory, setNewCategory] = useState<BattleCategory>("music");
  const [side1Name, setSide1Name] = useState("");
  const [side1Badge, setSide1Badge] = useState("");
  const [side1Hex, setSide1Hex] = useState("#0369A1");
  const [side2Name, setSide2Name] = useState("");
  const [side2Badge, setSide2Badge] = useState("");
  const [side2Hex, setSide2Hex] = useState("#BE123C");

  const [qSideId, setQSideId] = useState("");
  const [qPrompt, setQPrompt] = useState("");
  const [qOpts, setQOpts] = useState<[string, string, string, string]>(["", "", "", ""]);
  const [qCorrect, setQCorrect] = useState(0);
  const [qExplanation, setQExplanation] = useState("");
  const [qSource, setQSource] = useState("");
  const [bulkJson, setBulkJson] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);

  const [retireTargetId, setRetireTargetId] = useState<string | null>(null);
  const [retireReasonInput, setRetireReasonInput] = useState("");

  const [reportDraft, setReportDraft] = useState<{
    id: string;
    status: "resolved" | "dismissed";
  } | null>(null);
  const [reportNoteInput, setReportNoteInput] = useState("");

  const [renameUserId, setRenameUserId] = useState<string | null>(null);
  const [renameInput, setRenameInput] = useState("");

  const fetchAllData = useCallback(async () => {
    const [bRes, rRes, mRes, uRes] = await Promise.all([
      fetch("/api/admin/battles"),
      fetch("/api/admin/reports"),
      fetch("/api/admin/metrics"),
      fetch("/api/admin/users"),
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
    const uJson = uRes.ok
      ? ((await uRes.json()) as { users: AdminUserRow[] })
      : { users: [] };
    return { bJson, rJson, mJson, uJson };
  }, []);

  const refreshAll = useCallback(async () => {
    setError(null);
    try {
      const { bJson, rJson, mJson, uJson } = await fetchAllData();
      setBattles(bJson.battles);
      setQuestionCounts(bJson.questionCounts);
      setReports(rJson.reports);
      setUsers(uJson.users);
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
      .then(({ bJson, rJson, mJson, uJson }) => {
        if (!active) return;
        setBattles(bJson.battles);
        setQuestionCounts(bJson.questionCounts);
        if (bJson.battles[0]) {
          setSelectedBattleId((prev) => prev || bJson.battles[0]!.id);
          setQSideId((prev) => prev || bJson.battles[0]!.battle_sides[0]?.id || "");
        }
        setReports(rJson.reports);
        setUsers(uJson.users);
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

  async function handleBattleTier(
    battleId: string,
    battleTier: "flagship" | "community"
  ) {
    setError(null);
    setStatusMsg(null);
    const res = await fetch(`/api/admin/battles/${battleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ battleTier }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Tier update failed.");
      return;
    }
    setStatusMsg(
      battleTier === "flagship"
        ? "Battle promoted to Homepage Featured grid."
        : "Battle moved to Community Debates hub."
    );
    await refreshAll();
  }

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
          accentHex: side1Hex,
          badgeLabel: side1Badge,
        },
        side2: {
          name: side2Name,
          slug: side2Name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
          accentHex: side2Hex,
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
    if (!selectedBattleId || !effectiveQSideId) return;
    setError(null);
    setStatusMsg(null);

    const res = await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        battleId: selectedBattleId,
        sideId: effectiveQSideId,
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

  async function handleBulkImport(e: FormEvent) {
    e.preventDefault();
    if (!selectedBattleId || !effectiveQSideId || bulkBusy) return;
    setError(null);
    setStatusMsg(null);
    setBulkBusy(true);
    try {
      const parsed: unknown = JSON.parse(bulkJson);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        setError("Bulk import requires a non-empty JSON array of questions.");
        return;
      }
      const res = await fetch("/api/admin/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          battleId: selectedBattleId,
          sideId: effectiveQSideId,
          questions: parsed,
        }),
      });
      const json = (await res.json()) as { insertedCount?: number; error?: string };
      if (!res.ok) {
        setError(json.error ?? "Bulk import failed.");
        return;
      }
      setBulkJson("");
      setStatusMsg(`Imported ${json.insertedCount ?? parsed.length} questions.`);
      await loadQuestions(selectedBattleId);
      await refreshAll();
    } catch {
      setError("Invalid JSON syntax in bulk import payload.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleQuestionTransition(
    questionId: string,
    reviewStatus: QuestionReviewStatus,
    retiredReason?: string
  ) {
    setError(null);
    setStatusMsg(null);
    if (reviewStatus === "retired" && (!retiredReason || retiredReason.trim().length < 3)) {
      setError("Please provide a retirement reason (minimum 3 characters).");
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
    setRetireTargetId(null);
    setRetireReasonInput("");
    setStatusMsg(`Question marked ${reviewStatus}.`);
    await loadQuestions(selectedBattleId);
    await refreshAll();
  }

  async function handleResolveReport(
    reportId: string,
    status: "resolved" | "dismissed",
    note: string
  ) {
    setError(null);
    setStatusMsg(null);
    if (note.trim().length < 3) {
      setError("Enter a brief resolution note (minimum 3 characters).");
      return;
    }
    const res = await fetch("/api/admin/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: reportId, status, resolutionNote: note.trim() }),
    });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setError(json.error ?? "Failed to update report.");
      return;
    }
    setReportDraft(null);
    setReportNoteInput("");
    setStatusMsg(`Report ${status}.`);
    await refreshAll();
  }

  async function handleModerateUser(
    userId: string,
    payload: { status?: "active" | "banned"; displayName?: string }
  ) {
    setError(null);
    setStatusMsg(null);
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Failed to update user.");
      return;
    }
    setRenameUserId(null);
    setRenameInput("");
    setStatusMsg("User profile moderated.");
    await refreshAll();
  }

  const activeBattle = battles.find((b) => b.id === selectedBattleId);
  const effectiveQSideId = activeBattle?.battle_sides.some((s) => s.id === qSideId)
    ? qSideId
    : activeBattle?.battle_sides[0]?.id ?? "";
  const filteredUsers = users.filter((u) =>
    userSearch.trim().length === 0
      ? true
      : u.displayName.toLowerCase().includes(userSearch.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1.5 border-2 border-[#141414] bg-[#EBE4D5] p-1.5">
        {(["battles", "questions", "reports", "users", "metrics"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`min-h-[40px] flex-1 px-3 font-mono text-xs font-bold uppercase tracking-wider transition ${
              tab === t
                ? "bg-[#141414] text-[#F4EFE4]"
                : "text-[#575045] hover:text-[#141414]"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {statusMsg && (
        <p
          role="status"
          className="border-2 border-[#15803D] bg-[#DCFCE7] px-4 py-2.5 text-sm font-medium text-[#14532D]"
        >
          {statusMsg}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="border-2 border-[#B91C1C] bg-[#FEE2E2] px-4 py-2.5 text-sm font-medium text-[#7F1D1D]"
        >
          {error}
        </p>
      )}

      {loading ? (
        <div className="card-editorial h-40 animate-pulse bg-[#EBE4D5]" />
      ) : tab === "battles" ? (
        <div className="space-y-6">
          <div className="space-y-4">
            {battles.length === 0 ? (
              <p className="card-editorial p-5 text-sm text-[#575045]">
                No battles created yet. Create your first draft battle below.
              </p>
            ) : (
              battles.map((b) => (
                <div key={b.id} className="card-editorial space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#141414]/20 pb-3">
                    <div>
                      <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#575045]">
                        {b.category} • /{b.slug} •{" "}
                        {b.battle_tier === "community" ? "Community" : "Featured"}
                        {b.visibility === "unlisted" ? " (Unlisted)" : ""}
                      </p>
                      <h2 className="font-editorial text-xl font-black text-[#141414]">
                        {b.title}
                      </h2>
                    </div>
                    <span className="border border-[#141414] bg-[#EBE4D5] px-3 py-1 font-mono text-xs font-bold uppercase text-[#141414]">
                      {b.status}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {b.battle_sides.map((s) => {
                      const counts = questionCounts[`${b.id}:${s.id}`] ?? {};
                      const publishedCount = counts.published ?? 0;
                      return (
                        <div
                          key={s.id}
                          className="border-2 border-[#141414]/25 bg-[#F4EFE4] p-3 text-xs"
                          style={{ borderLeftWidth: "5px", borderLeftColor: s.accent_hex }}
                        >
                          <p className="font-bold text-[#141414]">{s.name}</p>
                          <p className="mt-1 font-mono text-[#575045]">
                            Published questions:{" "}
                            <span
                              className={
                                publishedCount >= 40
                                  ? "font-bold text-[#15803D]"
                                  : "font-bold text-[#B45309]"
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
                      className="btn-editorial-sm min-h-[40px] bg-[#15803D] px-4 font-mono text-xs font-bold uppercase text-white"
                    >
                      Publish
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBattleStatus(b.id, "draft")}
                      className="btn-editorial-sm min-h-[40px] bg-[#FFFDF8] px-4 font-mono text-xs font-bold uppercase text-[#141414] hover:bg-[#EBE4D5]"
                    >
                      Unpublish (Draft)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBattleStatus(b.id, "archived")}
                      className="btn-editorial-sm min-h-[40px] bg-[#EBE4D5] px-4 font-mono text-xs font-bold uppercase text-[#575045]"
                    >
                      Archive
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleBattleTier(
                          b.id,
                          b.battle_tier === "community" ? "flagship" : "community"
                        )
                      }
                      className="btn-editorial-sm min-h-[40px] bg-[#E0F2FE] px-4 font-mono text-xs font-bold uppercase text-[#0369A1]"
                    >
                      {b.battle_tier === "community"
                        ? "Promote to Homepage"
                        : "Move to Community"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleCreateBattle} className="card-editorial space-y-4 p-5">
            <h3 className="font-editorial text-lg font-bold text-[#141414]">
              Create Draft Battle
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                required
                placeholder="Title (e.g. Wizkid vs Davido)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className={INPUT_CLASS}
              />
              <input
                required
                placeholder="slug (e.g. wizkid-vs-davido)"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                className={INPUT_CLASS}
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as BattleCategory)}
                className={INPUT_CLASS}
              >
                {BATTLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex gap-2">
                <input
                  required
                  placeholder="Side 1 Name"
                  value={side1Name}
                  onChange={(e) => setSide1Name(e.target.value)}
                  className={`${INPUT_CLASS} flex-1`}
                />
                <input
                  required
                  placeholder="Badge"
                  value={side1Badge}
                  onChange={(e) => setSide1Badge(e.target.value)}
                  className={`${INPUT_CLASS} w-24`}
                />
                <input
                  type="color"
                  aria-label="Side 1 color"
                  value={side1Hex}
                  onChange={(e) => setSide1Hex(e.target.value)}
                  className="h-[44px] w-12 cursor-pointer border-2 border-[#141414] bg-[#FFFDF8] p-1"
                />
              </div>
              <div className="flex gap-2">
                <input
                  required
                  placeholder="Side 2 Name"
                  value={side2Name}
                  onChange={(e) => setSide2Name(e.target.value)}
                  className={`${INPUT_CLASS} flex-1`}
                />
                <input
                  required
                  placeholder="Badge"
                  value={side2Badge}
                  onChange={(e) => setSide2Badge(e.target.value)}
                  className={`${INPUT_CLASS} w-24`}
                />
                <input
                  type="color"
                  aria-label="Side 2 color"
                  value={side2Hex}
                  onChange={(e) => setSide2Hex(e.target.value)}
                  className="h-[44px] w-12 cursor-pointer border-2 border-[#141414] bg-[#FFFDF8] p-1"
                />
              </div>
            </div>
            <button
              type="submit"
              className="btn-editorial-sm min-h-[44px] bg-[#141414] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4] hover:bg-[#0369A1]"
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
              className={INPUT_CLASS}
            >
              {battles.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </div>

          {activeBattle && (
            <>
              <form onSubmit={handleCreateQuestion} className="card-editorial space-y-3 p-5">
                <h3 className="font-editorial text-lg font-bold text-[#141414]">
                  Add Single Reviewed Question
                </h3>
                <select
                  value={effectiveQSideId}
                  onChange={(e) => setQSideId(e.target.value)}
                  className={`${INPUT_CLASS} w-full`}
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
                  className={`${INPUT_CLASS} w-full`}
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
                      className={INPUT_CLASS}
                    />
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={qCorrect}
                    onChange={(e) => setQCorrect(Number(e.target.value))}
                    className={INPUT_CLASS}
                  >
                    <option value={0}>Correct: Option 1</option>
                    <option value={1}>Correct: Option 2</option>
                    <option value={2}>Correct: Option 3</option>
                    <option value={3}>Correct: Option 4</option>
                  </select>
                  <input
                    required
                    placeholder="Source citation (e.g. Official Discography Archive)"
                    value={qSource}
                    onChange={(e) => setQSource(e.target.value)}
                    className={`${INPUT_CLASS} sm:col-span-2`}
                  />
                </div>
                <input
                  required
                  placeholder="Brief factual explanation shown after answer..."
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  className={`${INPUT_CLASS} w-full`}
                />
                <button
                  type="submit"
                  className="btn-editorial-sm min-h-[44px] bg-[#141414] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4] hover:bg-[#0369A1]"
                >
                  Submit for Review
                </button>
              </form>

              <form onSubmit={handleBulkImport} className="card-editorial space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-editorial text-lg font-bold text-[#141414]">
                    Bulk JSON Question Import
                  </h3>
                  <span className="font-mono text-xs text-[#575045]">
                    Target side: {activeBattle.battle_sides.find((s) => s.id === effectiveQSideId)?.name ?? "Select above"}
                  </span>
                </div>
                <textarea
                  rows={5}
                  required
                  placeholder='[{"prompt":"...","options":["A","B","C","D"],"correctOption":0,"explanation":"...","sourceReference":"...","reviewStatus":"published"}]'
                  value={bulkJson}
                  onChange={(e) => setBulkJson(e.target.value)}
                  className="w-full border-2 border-[#141414] bg-[#FFFDF8] p-3 font-mono text-xs text-[#141414] placeholder:text-[#8C8375] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]"
                />
                <button
                  type="submit"
                  disabled={bulkBusy}
                  className="btn-editorial-sm min-h-[44px] bg-[#0369A1] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#FFFDF8] hover:bg-[#141414] disabled:opacity-60"
                >
                  {bulkBusy ? "Importing..." : "Import Questions Batch (up to 200)"}
                </button>
              </form>
            </>
          )}

          <div className="space-y-3">
            {questions.map((q) => (
              <div key={q.id} className="card-editorial-sm space-y-2 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="border border-[#141414] bg-[#EBE4D5] px-2.5 py-0.5 font-mono text-xs font-bold uppercase text-[#141414]">
                    {q.reviewStatus}
                  </span>
                  <span className="font-mono text-xs text-[#575045]">
                    Source: {q.sourceReference}
                  </span>
                </div>
                <p className="font-bold text-[#141414]">{q.prompt}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {q.reviewStatus !== "published" && (
                    <button
                      type="button"
                      onClick={() => handleQuestionTransition(q.id, "published")}
                      className="btn-editorial-sm bg-[#15803D] px-3 py-1.5 font-mono text-xs font-bold uppercase text-white"
                    >
                      Approve &amp; Publish
                    </button>
                  )}
                  {q.reviewStatus !== "retired" && retireTargetId !== q.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setRetireTargetId(q.id);
                        setRetireReasonInput("");
                      }}
                      className="btn-editorial-sm bg-[#FEE2E2] px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#B91C1C]"
                    >
                      Retire
                    </button>
                  )}
                </div>

                {retireTargetId === q.id && (
                  <div className="mt-2 flex flex-wrap gap-2 border-t border-[#141414]/20 pt-2">
                    <input
                      type="text"
                      placeholder="Reason for retiring this question..."
                      value={retireReasonInput}
                      onChange={(e) => setRetireReasonInput(e.target.value)}
                      className={`${INPUT_CLASS} flex-1`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleQuestionTransition(q.id, "retired", retireReasonInput)
                      }
                      className="btn-editorial-sm bg-[#B91C1C] px-3 py-1.5 font-mono text-xs font-bold uppercase text-white"
                    >
                      Confirm Retire
                    </button>
                    <button
                      type="button"
                      onClick={() => setRetireTargetId(null)}
                      className="btn-editorial-sm bg-[#FFFDF8] px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#141414]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : tab === "reports" ? (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <p className="card-editorial p-5 text-sm text-[#575045]">
              No reports in the moderation queue.
            </p>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="card-editorial-sm space-y-2 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#141414]">{r.reason}</span>
                  <span className="border border-[#141414] bg-[#FEF3C7] px-2.5 py-0.5 font-mono text-xs font-bold uppercase text-[#92400E]">
                    {r.status}
                  </span>
                </div>
                <p className="text-[#3F3A31]">{r.details}</p>
                {r.contact_email && (
                  <p className="font-mono text-xs text-[#575045]">
                    Contact: {r.contact_email}
                  </p>
                )}
                {r.status === "open" && reportDraft?.id !== r.id && (
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setReportDraft({ id: r.id, status: "resolved" });
                        setReportNoteInput("");
                      }}
                      className="btn-editorial-sm bg-[#15803D] px-3 py-1.5 font-mono text-xs font-bold uppercase text-white"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReportDraft({ id: r.id, status: "dismissed" });
                        setReportNoteInput("");
                      }}
                      className="btn-editorial-sm bg-[#FFFDF8] px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#141414]"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {reportDraft?.id === r.id && (
                  <div className="mt-2 flex flex-wrap gap-2 border-t border-[#141414]/20 pt-2">
                    <input
                      type="text"
                      placeholder="Enter resolution note..."
                      value={reportNoteInput}
                      onChange={(e) => setReportNoteInput(e.target.value)}
                      className={`${INPUT_CLASS} flex-1`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleResolveReport(r.id, reportDraft.status, reportNoteInput)
                      }
                      className="btn-editorial-sm bg-[#141414] px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#F4EFE4]"
                    >
                      Confirm {reportDraft.status}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportDraft(null)}
                      className="btn-editorial-sm bg-[#FFFDF8] px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#141414]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : tab === "users" ? (
        <div className="space-y-4">
          <input
            type="search"
            placeholder="Filter players by display name..."
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            className={`${INPUT_CLASS} w-full`}
          />

          <div className="space-y-3">
            {filteredUsers.map((u) => (
              <div key={u.id} className="card-editorial-sm space-y-2 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#141414]">
                      {u.displayName}{" "}
                      <span className="font-mono text-xs font-normal text-[#575045]">
                        ({u.id.slice(0, 8)})
                      </span>
                    </p>
                    <p className="font-mono text-xs uppercase text-[#575045]">
                      Role: {u.role} • Status:{" "}
                      <span
                        className={
                          u.status === "banned"
                            ? "font-bold text-[#B91C1C]"
                            : "font-bold text-[#15803D]"
                        }
                      >
                        {u.status}
                      </span>
                    </p>
                  </div>

                  {u.role !== "admin" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleModerateUser(u.id, {
                            status: u.status === "active" ? "banned" : "active",
                          })
                        }
                        className={`btn-editorial-sm px-3 py-1.5 font-mono text-xs font-bold uppercase ${
                          u.status === "active"
                            ? "bg-[#FEE2E2] text-[#B91C1C]"
                            : "bg-[#DCFCE7] text-[#15803D]"
                        }`}
                      >
                        {u.status === "active" ? "Suspend" : "Reinstate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenameUserId(u.id);
                          setRenameInput(u.displayName);
                        }}
                        className="btn-editorial-sm bg-[#FFFDF8] px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#141414]"
                      >
                        Rename
                      </button>
                    </div>
                  )}
                </div>

                {renameUserId === u.id && (
                  <div className="mt-2 flex flex-wrap gap-2 border-t border-[#141414]/20 pt-2">
                    <input
                      type="text"
                      minLength={2}
                      maxLength={32}
                      value={renameInput}
                      onChange={(e) => setRenameInput(e.target.value)}
                      className={`${INPUT_CLASS} flex-1`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleModerateUser(u.id, { displayName: renameInput })
                      }
                      className="btn-editorial-sm bg-[#141414] px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#F4EFE4]"
                    >
                      Save Name
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenameUserId(null)}
                      className="btn-editorial-sm bg-[#FFFDF8] px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#141414]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card-editorial-sm p-4">
              <p className="font-mono text-xs uppercase text-[#575045]">Total Attempts</p>
              <p className="mt-1 font-mono text-2xl font-black text-[#141414] tabular-ledger">
                {metrics?.totalAttempts ?? 0}
              </p>
            </div>
            <div className="card-editorial-sm p-4">
              <p className="font-mono text-xs uppercase text-[#575045]">
                Completed Attempts
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-[#15803D] tabular-ledger">
                {metrics?.completedAttempts ?? 0}
              </p>
            </div>
            <div className="card-editorial-sm p-4">
              <p className="font-mono text-xs uppercase text-[#575045]">
                Completion Rate
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-[#0369A1] tabular-ledger">
                {metrics?.completionRate ?? 0}%
              </p>
            </div>
          </div>

          <div className="card-editorial p-5">
            <h3 className="font-editorial mb-3 text-base font-bold text-[#141414]">
              Funnel Events
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(metrics?.eventCounts ?? {}).map(([event, count]) => (
                <div
                  key={event}
                  className="flex items-center justify-between border border-[#141414]/25 bg-[#F4EFE4] px-3 py-2 text-xs"
                >
                  <span className="font-mono text-[#3F3A31]">{event}</span>
                  <span className="font-mono font-bold text-[#141414]">{count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card-editorial p-5">
            <h3 className="font-editorial mb-3 text-base font-bold text-[#141414]">
              Audit Log
            </h3>
            <div className="space-y-2 text-xs">
              {(metrics?.auditLogs ?? []).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 border border-[#141414]/25 bg-[#F4EFE4] px-3 py-2"
                >
                  <span className="font-mono font-bold text-[#0369A1]">
                    {log.action}
                  </span>
                  <span className="font-mono text-[#575045]">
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
