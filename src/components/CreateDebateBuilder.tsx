"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import {
  deriveSideBadge,
  parseBulkQuestionsInput,
  slugifyDebateText,
  type ParsedDebateQuestionInput,
} from "@/lib/debate-parser";
import {
  BATTLE_CATEGORIES,
  type BattleCategory,
  type BattleVisibility,
  type QuestionScope,
} from "@/types/domain";

const INPUT_CLASS =
  "min-h-[44px] w-full border-2 border-[#141414] bg-[#FFFDF8] px-3 text-sm text-[#141414] placeholder:text-[#8C8375] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]";

function makeEmptyQuestion(sideSlot: 1 | 2 | null = null): ParsedDebateQuestionInput {
  return {
    sideSlot,
    prompt: "",
    options: ["", "", "", ""],
    correctOption: 0,
    explanation: "",
    sourceReference: "",
  };
}

export function CreateDebateBuilder() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [category, setCategory] = useState<BattleCategory>("culture");
  const [description, setDescription] = useState("");
  const [questionScope, setQuestionScope] = useState<QuestionScope>("shared");
  const [visibility, setVisibility] = useState<BattleVisibility>("public");
  const [stakeThreshold, setStakeThreshold] = useState<number>(15);

  const [side1Name, setSide1Name] = useState("");
  const [side1Badge, setSide1Badge] = useState("");
  const [side1Hex, setSide1Hex] = useState("#0369A1");

  const [side2Name, setSide2Name] = useState("");
  const [side2Badge, setSide2Badge] = useState("");
  const [side2Hex, setSide2Hex] = useState("#BE123C");

  const [questions, setQuestions] = useState<ParsedDebateQuestionInput[]>(() =>
    Array.from({ length: 8 }, () => makeEmptyQuestion(null))
  );
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pasteMsg, setPasteMsg] = useState<string | null>(null);

  const effectiveSlug = customSlug.trim()
    ? slugifyDebateText(customSlug)
    : slugifyDebateText(title, "new-debate");

  function handleQuestionScopeChange(nextScope: QuestionScope) {
    setQuestionScope(nextScope);
    if (nextScope === "shared") {
      setQuestions((prev) =>
        prev.map((q) => ({ ...q, sideSlot: null }))
      );
    } else {
      setQuestions((prev) => {
        const resized =
          prev.length >= 10
            ? prev
            : [
                ...prev,
                ...Array.from({ length: 10 - prev.length }, () =>
                  makeEmptyQuestion(1)
                ),
              ];
        return resized.map((q, idx) => ({
          ...q,
          sideSlot: q.sideSlot ?? (idx < Math.ceil(resized.length / 2) ? 1 : 2),
        }));
      });
    }
  }

  function updateQuestion(
    index: number,
    patch: Partial<ParsedDebateQuestionInput>
  ) {
    setQuestions((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  function updateOption(qIndex: number, optIdx: number, val: string) {
    setQuestions((prev) =>
      prev.map((item, idx) => {
        if (idx !== qIndex) return item;
        const nextOpts: [string, string, string, string] = [...item.options];
        nextOpts[optIdx] = val;
        return { ...item, options: nextOpts };
      })
    );
  }

  function handleImportPaste() {
    setPasteMsg(null);
    const parsed = parseBulkQuestionsInput(pasteText);
    if (parsed.error) {
      setPasteMsg(parsed.error);
      return;
    }
    const hydrated = parsed.questions.map((q, idx) => ({
      ...q,
      sideSlot:
        questionScope === "shared"
          ? null
          : q.sideSlot ?? (idx % 2 === 0 ? 1 : 2),
    }));
    setQuestions(hydrated);
    setPasteOpen(false);
    setPasteMsg(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const s1Name = side1Name.trim();
      const s2Name = side2Name.trim();
      const payload = {
        title: title.trim(),
        slug: effectiveSlug,
        category,
        description: description.trim(),
        questionScope,
        visibility,
        minEligiblePerSide: stakeThreshold,
        side1: {
          name: s1Name,
          slug: slugifyDebateText(s1Name, "side-1"),
          accentHex: side1Hex,
          badgeLabel: (side1Badge.trim() || deriveSideBadge(s1Name, "S1")).slice(0, 12),
        },
        side2: {
          name: s2Name,
          slug: slugifyDebateText(s2Name, "side-2"),
          accentHex: side2Hex,
          badgeLabel: (side2Badge.trim() || deriveSideBadge(s2Name, "S2")).slice(0, 12),
        },
        questions: questions.map((q) => ({
          sideSlot: questionScope === "shared" ? null : q.sideSlot ?? 1,
          prompt: q.prompt.trim(),
          options: q.options.map((o) => o.trim()) as [string, string, string, string],
          correctOption: q.correctOption,
          explanation: q.explanation.trim(),
          sourceReference: q.sourceReference.trim() || "Community Debate Source",
        })),
      };

      const res = await fetch("/api/debates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        debate?: { slug: string };
        error?: string;
      };
      if (!res.ok || !json.debate) {
        setError(json.error ?? "Could not publish debate. Review fields and retry.");
        return;
      }

      router.push(`/b/${json.debate.slug}`);
      router.refresh();
    } catch {
      setError("Network error while creating debate. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      {error && (
        <p
          role="alert"
          className="border-2 border-[#B91C1C] bg-[#FEE2E2] px-4 py-3 text-sm font-medium text-[#7F1D1D]"
        >
          {error}
        </p>
      )}

      {/* Step 1: Topic & Camps */}
      <section className="card-editorial space-y-4 p-5 sm:p-6">
        <div className="border-b-2 border-[#141414] pb-3">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0369A1]">
            Step 01 • Frame The Argument
          </p>
          <h2 className="font-editorial text-2xl font-black text-[#141414]">
            Debate Topic &amp; Two Camps
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-xs font-bold uppercase text-[#141414]">
              Debate Title
            </label>
            <input
              required
              minLength={5}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Kendrick Lamar vs Drake"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-xs font-bold uppercase text-[#141414]">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as BattleCategory)}
              className={INPUT_CLASS}
            >
              {BATTLE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-xs font-bold uppercase text-[#141414]">
              Custom URL Slug
            </label>
            <input
              value={customSlug}
              onChange={(e) => setCustomSlug(e.target.value)}
              placeholder={effectiveSlug}
              className={INPUT_CLASS}
            />
            <p className="mt-1 font-mono text-[10px] text-[#575045]">
              Live link: /b/{effectiveSlug}
            </p>
          </div>
          <div>
            <label className="mb-1 block font-mono text-xs font-bold uppercase text-[#141414]">
              Debate Premise
            </label>
            <input
              required
              minLength={10}
              maxLength={320}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What question settles this online argument?"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid gap-4 pt-2 sm:grid-cols-2">
          <div className="space-y-2.5 border-2 border-[#141414] bg-[#F4EFE4] p-4">
            <p className="font-mono text-xs font-bold uppercase text-[#141414]">
              Side 1 (Camp A)
            </p>
            <input
              required
              maxLength={60}
              value={side1Name}
              onChange={(e) => setSide1Name(e.target.value)}
              placeholder="e.g. Team Kendrick"
              className={INPUT_CLASS}
            />
            <div className="flex gap-2">
              <input
                maxLength={12}
                value={side1Badge}
                onChange={(e) => setSide1Badge(e.target.value)}
                placeholder={`Badge (${deriveSideBadge(side1Name, "KDOT")})`}
                className={INPUT_CLASS}
              />
              <input
                type="color"
                aria-label="Side 1 color"
                value={side1Hex}
                onChange={(e) => setSide1Hex(e.target.value)}
                className="h-[44px] w-14 shrink-0 cursor-pointer border-2 border-[#141414] bg-[#FFFDF8] p-1"
              />
            </div>
          </div>

          <div className="space-y-2.5 border-2 border-[#141414] bg-[#F4EFE4] p-4">
            <p className="font-mono text-xs font-bold uppercase text-[#141414]">
              Side 2 (Camp B)
            </p>
            <input
              required
              maxLength={60}
              value={side2Name}
              onChange={(e) => setSide2Name(e.target.value)}
              placeholder="e.g. Team Drake"
              className={INPUT_CLASS}
            />
            <div className="flex gap-2">
              <input
                maxLength={12}
                value={side2Badge}
                onChange={(e) => setSide2Badge(e.target.value)}
                placeholder={`Badge (${deriveSideBadge(side2Name, "OVO")})`}
                className={INPUT_CLASS}
              />
              <input
                type="color"
                aria-label="Side 2 color"
                value={side2Hex}
                onChange={(e) => setSide2Hex(e.target.value)}
                className="h-[44px] w-14 shrink-0 cursor-pointer border-2 border-[#141414] bg-[#FFFDF8] p-1"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Step 2: Fairness & Stakes */}
      <section className="card-editorial space-y-4 p-5 sm:p-6">
        <div className="border-b-2 border-[#141414] pb-3">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0369A1]">
            Step 02 • Rules &amp; Stake Level
          </p>
          <h2 className="font-editorial text-2xl font-black text-[#141414]">
            Fairness, Visibility &amp; Verdict Threshold
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block font-mono text-xs font-bold uppercase text-[#141414]">
              Quiz Pool Format
            </label>
            <select
              value={questionScope}
              onChange={(e) => handleQuestionScopeChange(e.target.value as QuestionScope)}
              className={INPUT_CLASS}
            >
              <option value="shared">Shared Fair Pool (8+ Qs, Anti-Rigging)</option>
              <option value="side_specific">Side-Specific (5+ Qs per side)</option>
            </select>
            <p className="mt-1 text-[11px] text-[#575045]">
              {questionScope === "shared"
                ? "Recommended: both camps draw from one neutral pool."
                : "Each camp gets dedicated questions."}
            </p>
          </div>

          <div>
            <label className="mb-1 block font-mono text-xs font-bold uppercase text-[#141414]">
              Official Verdict Stake
            </label>
            <select
              value={stakeThreshold}
              onChange={(e) => setStakeThreshold(Number(e.target.value))}
              className={INPUT_CLASS}
            >
              <option value={5}>Group Chat Banter (5 fans/side)</option>
              <option value={15}>Community War (15 fans/side)</option>
              <option value={30}>Full Scale Debate (30 fans/side)</option>
            </select>
            <p className="mt-1 text-[11px] text-[#575045]">
              Scores update immediately; verdict locks when both sides hit this count.
            </p>
          </div>

          <div>
            <label className="mb-1 block font-mono text-xs font-bold uppercase text-[#141414]">
              Discovery Listing
            </label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as BattleVisibility)}
              className={INPUT_CLASS}
            >
              <option value="public">Public (Listed on Community Hub)</option>
              <option value="unlisted">Unlisted (Shareable Link Only)</option>
            </select>
            <p className="mt-1 text-[11px] text-[#575045]">
              Unlisted keeps private group chat beef off the public directory.
            </p>
          </div>
        </div>
      </section>

      {/* Step 3: Proof Questions */}
      <section className="card-editorial space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#141414] pb-3">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0369A1]">
              Step 03 • Verify Real Knowledge
            </p>
            <h2 className="font-editorial text-2xl font-black text-[#141414]">
              Proof Questions ({questions.length} loaded)
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPasteOpen((v) => !v)}
              className="btn-editorial-sm inline-flex items-center gap-1.5 bg-[#FEF3C7] px-3 py-2 font-mono text-xs font-bold uppercase text-[#92400E]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pasteOpen ? "Hide Quick Paste" : "Quick Paste Import"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setQuestions((prev) => [
                  ...prev,
                  makeEmptyQuestion(questionScope === "shared" ? null : 1),
                ])
              }
              className="btn-editorial-sm inline-flex items-center gap-1 bg-[#FFFDF8] px-3 py-2 font-mono text-xs font-bold uppercase text-[#141414]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Question</span>
            </button>
          </div>
        </div>

        {pasteOpen && (
          <div className="space-y-3 border-2 border-[#141414] bg-[#F4EFE4] p-4">
            <p className="text-xs font-bold text-[#141414]">
              Paste blank-line-separated blocks (mark the right option with{" "}
              <code>*</code> or <code>Answer: B</code>) OR a JSON array:
            </p>
            <textarea
              rows={7}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`Q: Which album earned a Pulitzer Prize in 2018?\nA) Views\nB) DAMN. *\nC) Scorpion\nD) Take Care\nSource: Pulitzer Archive\n\nQ: Next question...`}
              className="w-full border-2 border-[#141414] bg-[#FFFDF8] p-3 font-mono text-xs text-[#141414]"
            />
            {pasteMsg && (
              <p className="text-xs font-bold text-[#B91C1C]">{pasteMsg}</p>
            )}
            <button
              type="button"
              onClick={handleImportPaste}
              className="btn-editorial-sm bg-[#141414] px-4 py-2 font-mono text-xs font-bold uppercase text-[#F4EFE4]"
            >
              Parse Into Cards
            </button>
          </div>
        )}

        <div className="space-y-4">
          {questions.map((q, idx) => (
            <div
              key={idx}
              className="space-y-3 border-2 border-[#141414] bg-[#F4EFE4]/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-black uppercase text-[#141414]">
                  Question #{String(idx + 1).padStart(2, "0")}
                </span>
                <div className="flex items-center gap-2">
                  {questionScope === "side_specific" && (
                    <select
                      value={q.sideSlot ?? 1}
                      onChange={(e) =>
                        updateQuestion(idx, {
                          sideSlot: Number(e.target.value) as 1 | 2,
                        })
                      }
                      className="border border-[#141414] bg-[#FFFDF8] px-2 py-1 font-mono text-xs font-bold"
                    >
                      <option value={1}>For {side1Name || "Side 1"}</option>
                      <option value={2}>For {side2Name || "Side 2"}</option>
                    </select>
                  )}
                  {questions.length > (questionScope === "shared" ? 8 : 10) && (
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove question ${idx + 1}`}
                      className="border border-[#141414] bg-[#FEE2E2] p-1.5 text-[#7F1D1D] hover:bg-[#FECACA]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <input
                required
                minLength={10}
                value={q.prompt}
                onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                placeholder="Write a clear factual question (min 10 chars)..."
                className={INPUT_CLASS}
              />

              <div className="grid gap-2.5 sm:grid-cols-2">
                {([0, 1, 2, 3] as const).map((optIdx) => (
                  <div key={optIdx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct-${idx}`}
                      checked={q.correctOption === optIdx}
                      onChange={() => updateQuestion(idx, { correctOption: optIdx })}
                      aria-label={`Mark option ${["A", "B", "C", "D"][optIdx]} as correct`}
                      className="h-4 w-4 accent-[#15803D]"
                    />
                    <input
                      required
                      value={q.options[optIdx]}
                      onChange={(e) => updateOption(idx, optIdx, e.target.value)}
                      placeholder={`Option ${["A", "B", "C", "D"][optIdx]}`}
                      className={INPUT_CLASS}
                    />
                  </div>
                ))}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  value={q.sourceReference}
                  onChange={(e) =>
                    updateQuestion(idx, { sourceReference: e.target.value })
                  }
                  placeholder="Fact source (optional, e.g. Billboard / ESPN)"
                  className={INPUT_CLASS}
                />
                <input
                  value={q.explanation}
                  onChange={(e) => updateQuestion(idx, { explanation: e.target.value })}
                  placeholder="1-line explanation after answer (optional)"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <button
        type="submit"
        disabled={submitting}
        className="btn-editorial inline-flex min-h-[54px] w-full items-center justify-center bg-[#141414] px-6 font-mono text-xs font-bold uppercase tracking-widest text-[#F4EFE4] hover:bg-[#0369A1] disabled:opacity-60"
      >
        {submitting
          ? "Publishing Live Debate..."
          : `Publish ${visibility === "unlisted" ? "Unlisted" : "Community"} Debate →`}
      </button>
    </form>
  );
}
