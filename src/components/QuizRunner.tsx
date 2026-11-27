"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { getContrastInk } from "@/lib/color-contrast";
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href={`/b/${attempt.battleSlug}`}
          className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#575045] underline underline-offset-4 hover:text-[#141414]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Battle</span>
        </Link>
        <span className="font-mono text-[11px] text-[#575045]">
          Progress saves after every answer
        </span>
      </div>

      <div
        className="card-editorial-sm flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
        style={{ borderLeftWidth: "6px", borderLeftColor: attempt.sideAccentHex }}
      >
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#575045]">
            {attempt.battleTitle}
          </p>
          <span
            className="inline-block border border-[#141414] px-2 py-0.5 font-mono text-xs font-bold uppercase"
            style={{
              backgroundColor: attempt.sideAccentHex,
              color: getContrastInk(attempt.sideAccentHex),
            }}
          >
            {attempt.sideName}
          </span>
        </div>
        <div className="text-right">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#575045]">
            Recorded Score
          </p>
          <p className="font-mono text-2xl font-black text-[#141414] tabular-ledger">
            {attempt.score}
            <span className="text-sm font-medium text-[#575045]"> / 50</span>
          </p>
        </div>
      </div>

      <div
        className="space-y-2"
        aria-label={`Question ${currentIdx + 1} of ${attempt.questions.length}`}
      >
        <div className="flex items-center justify-between font-mono text-xs font-bold uppercase tracking-wider text-[#141414]">
          <span>
            Question 0{currentIdx + 1} of 0{attempt.questions.length}
          </span>
          <span className="text-[#575045]">{answeredCount}/5 answered</span>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {attempt.questions.map((q, idx) => {
            const done = q.selectedOption !== null;
            const active = idx === currentIdx;
            return (
              <div
                key={q.order}
                className={`h-2.5 border border-[#141414] transition-colors ${
                  done
                    ? q.isCorrect
                      ? "bg-[#15803D]"
                      : "bg-[#B91C1C]"
                    : active
                      ? "bg-[#141414]"
                      : "bg-[#EBE4D5]"
                }`}
              />
            );
          })}
        </div>
      </div>

      <article className="card-editorial space-y-5 p-5 sm:p-6">
        <h1 className="font-editorial text-xl font-bold leading-snug text-[#141414] sm:text-2xl">
          {currentQuestion.prompt}
        </h1>

        <div className="space-y-3">
          {currentQuestion.options.map((optionText, optIdx) => {
            const isChosen = currentQuestion.selectedOption === optIdx;
            const isCorrectOpt = currentQuestion.correctOption === optIdx;
            const showOutcome = isQuestionAnswered;

            let cardClasses =
              "border-2 border-[#141414] bg-[#F4EFE4]/60 text-[#141414] hover:bg-[#FFFDF8] hover:shadow-[3px_3px_0_#141414]";
            if (showOutcome) {
              if (isCorrectOpt) {
                cardClasses =
                  "border-2 border-[#15803D] bg-[#DCFCE7] text-[#14532D] shadow-[3px_3px_0_#15803D]";
              } else if (isChosen && !isCorrectOpt) {
                cardClasses =
                  "border-2 border-[#B91C1C] bg-[#FEE2E2] text-[#7F1D1D]";
              } else {
                cardClasses =
                  "border-2 border-[#141414]/25 bg-[#EBE4D5]/50 text-[#575045] opacity-65";
              }
            }

            return (
              <button
                key={optIdx}
                type="button"
                disabled={submitting || isQuestionAnswered}
                onClick={() => handleSelectOption(optIdx)}
                className={`flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141414] disabled:cursor-default ${cardClasses}`}
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center border border-[#141414] font-mono text-xs font-bold ${
                      showOutcome && isCorrectOpt
                        ? "bg-[#15803D] text-white"
                        : showOutcome && isChosen && !isCorrectOpt
                          ? "bg-[#B91C1C] text-white"
                          : "bg-[#FFFDF8] text-[#141414]"
                    }`}
                  >
                    {OPTION_LABELS[optIdx]}
                  </span>
                  <span>{optionText}</span>
                </div>

                {showOutcome && isCorrectOpt && (
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-[#15803D]"
                    aria-label="Correct answer"
                  />
                )}
                {showOutcome && isChosen && !isCorrectOpt && (
                  <XCircle
                    className="h-5 w-5 shrink-0 text-[#B91C1C]"
                    aria-label="Incorrect selection"
                  />
                )}
              </button>
            );
          })}
        </div>

        {error && (
          <p
            role="alert"
            className="border-2 border-[#B91C1C] bg-[#FEE2E2] px-3.5 py-2.5 text-sm font-medium text-[#7F1D1D]"
          >
            {error}
          </p>
        )}

        {isQuestionAnswered && (
          <div className="space-y-3 border-2 border-[#141414] bg-[#F4EFE4] p-4">
            <div className="flex items-center justify-between border-b border-[#141414]/20 pb-2">
              <span
                className={`font-mono text-xs font-bold uppercase tracking-wider ${
                  currentQuestion.isCorrect ? "text-[#15803D]" : "text-[#B91C1C]"
                }`}
              >
                {currentQuestion.isCorrect
                  ? "+10 points — Correct"
                  : "0 points — Incorrect"}
              </span>
              {lastFeedback?.alreadySubmitted && (
                <span className="font-mono text-[11px] uppercase text-[#575045]">
                  Saved
                </span>
              )}
            </div>
            {currentQuestion.explanation && (
              <p className="text-xs leading-relaxed text-[#3F3A31]">
                {currentQuestion.explanation}
              </p>
            )}
            {currentQuestion.sourceReference && (
              <p className="font-mono text-[11px] text-[#575045]">
                Source: {currentQuestion.sourceReference}
              </p>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="btn-editorial-sm inline-flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#141414] px-5 font-mono text-xs font-bold uppercase tracking-widest text-[#F4EFE4] hover:bg-[#0369A1]"
            >
              <span>
                {attempt.status === "completed" ||
                currentIdx >= attempt.questions.length - 1
                  ? "View Verified Result Card"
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
