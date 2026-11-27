"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import type { AttemptState, SubmitAnswerResult } from "@/types/domain";

const OPTION_LABELS = ["A", "B", "C", "D"] as const;

export function QuizRunner({ initialAttempt }: { initialAttempt: AttemptState }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState<AttemptState>(initialAttempt);

  const firstUnansweredIdx = attempt.questions.findIndex(
    (q) => q.selectedOption === null
  );
  const [currentIdx, setCurrentIdx] = useState<number>(
    firstUnansweredIdx === -1 ? 0 : firstUnansweredIdx
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFeedback, setLastFeedback] = useState<SubmitAnswerResult | null>(null);

  const currentQuestion = attempt.questions[currentIdx];

  if (!currentQuestion) {
    return null;
  }

  const answeredCount = attempt.questions.filter(
    (q) => q.selectedOption !== null
  ).length;
  const isQuestionAnswered = currentQuestion.selectedOption !== null;

  async function handleSelectOption(optionIdx: number) {
    if (submitting || isQuestionAnswered || !currentQuestion) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/attempts/${attempt.attemptId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionOrder: currentQuestion.order,
          selectedOption: optionIdx,
        }),
      });
      const json = (await res.json()) as {
        result?: SubmitAnswerResult;
        error?: string;
      };
      if (!res.ok || !json.result) {
        setError(json.error ?? "Failed to submit answer. Retry safely.");
        return;
      }

      const result = json.result;
      setLastFeedback(result);

      setAttempt((prev) => ({
        ...prev,
        score: result.totalScore,
        status: result.attemptCompleted ? "completed" : "in_progress",
        questions: prev.questions.map((q) =>
          q.order === result.questionOrder
            ? {
                ...q,
                selectedOption: result.selectedOption,
                isCorrect: result.isCorrect,
                points: result.pointsAwarded,
                correctOption: result.correctOption,
                explanation: result.explanation,
                sourceReference: result.sourceReference,
              }
            : q
        ),
      }));
    } catch {
      setError("Network interruption. Your progress is safe—tap your answer again.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleNext() {
    setLastFeedback(null);
    setError(null);
    if (attempt.status === "completed" || currentIdx >= attempt.questions.length - 1) {
      router.push(`/b/${attempt.battleSlug}/result/${attempt.attemptId}`);
      router.refresh();
      return;
    }
    setCurrentIdx((idx) => idx + 1);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#121722] px-4 py-3">
        <div>
          <p className="text-xs font-medium text-slate-400">{attempt.battleTitle}</p>
          <p className="text-sm font-bold text-white" style={{ color: attempt.sideAccentHex }}>
            {attempt.sideName}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">Current Score</p>
          <p className="font-mono text-lg font-bold text-white">{attempt.score} / 50</p>
        </div>
      </div>

      <div className="space-y-1.5" aria-label={`Question ${currentIdx + 1} of ${attempt.questions.length}`}>
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Question {currentIdx + 1} of {attempt.questions.length}
          </span>
          <span className="font-mono">{answeredCount}/5 answered</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {attempt.questions.map((q, idx) => {
            const done = q.selectedOption !== null;
            const active = idx === currentIdx;
            return (
              <div
                key={q.order}
                className={`h-2 rounded-full transition-colors ${
                  done
                    ? q.isCorrect
                      ? "bg-emerald-500"
                      : "bg-rose-500"
                    : active
                      ? "bg-sky-400"
                      : "bg-white/15"
                }`}
              />
            );
          })}
        </div>
      </div>

      <article className="space-y-4 rounded-2xl border border-white/10 bg-[#121722] p-5">
        <h1 className="text-lg font-bold leading-snug text-white sm:text-xl">
          {currentQuestion.prompt}
        </h1>

        <div className="space-y-2.5">
          {currentQuestion.options.map((optionText, optIdx) => {
            const isChosen = currentQuestion.selectedOption === optIdx;
            const isCorrectOpt = currentQuestion.correctOption === optIdx;
            const showOutcome = isQuestionAnswered;

            let cardClasses =
              "border-white/15 bg-[#090c12] text-slate-100 hover:border-sky-400/60";
            if (showOutcome) {
              if (isCorrectOpt) {
                cardClasses =
                  "border-emerald-400 bg-emerald-500/15 text-emerald-100";
              } else if (isChosen && !isCorrectOpt) {
                cardClasses = "border-rose-400 bg-rose-500/15 text-rose-100";
              } else {
                cardClasses = "border-white/10 bg-[#090c12] text-slate-400 opacity-65";
              }
            }

            return (
              <button
                key={optIdx}
                type="button"
                disabled={submitting || isQuestionAnswered}
                onClick={() => handleSelectOption(optIdx)}
                className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:cursor-default ${cardClasses}`}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 font-mono text-xs font-bold">
                    {OPTION_LABELS[optIdx]}
                  </span>
                  <span>{optionText}</span>
                </div>

                {showOutcome && isCorrectOpt && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" aria-label="Correct answer" />
                )}
                {showOutcome && isChosen && !isCorrectOpt && (
                  <XCircle className="h-5 w-5 shrink-0 text-rose-400" aria-label="Incorrect selection" />
                )}
              </button>
            );
          })}
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-200">
            {error}
          </p>
        )}

        {isQuestionAnswered && (
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#090c12] p-4">
            <div className="flex items-center justify-between">
              <span
                className={`text-sm font-bold ${
                  currentQuestion.isCorrect ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {currentQuestion.isCorrect ? "+10 points — Correct" : "0 points — Incorrect"}
              </span>
              {lastFeedback?.alreadySubmitted && (
                <span className="text-[11px] text-slate-400">Saved</span>
              )}
            </div>
            {currentQuestion.explanation && (
              <p className="text-xs leading-relaxed text-slate-300">
                {currentQuestion.explanation}
              </p>
            )}
            {currentQuestion.sourceReference && (
              <p className="text-[11px] text-slate-500">
                Source: {currentQuestion.sourceReference}
              </p>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-bold text-slate-950 hover:bg-sky-400"
            >
              <span>
                {attempt.status === "completed" ||
                currentIdx >= attempt.questions.length - 1
                  ? "View Verified Result"
                  : "Next Question"}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </article>
    </div>
  );
}
