"use client";

import { useState, useEffect, useRef } from "react";
import { useLessonSocket } from "../contexts/LessonSocketContext";

interface QuizOverlayProps {
  lessonId: string;
}

export const QuizOverlay = ({ lessonId }: QuizOverlayProps) => {
  const {
    quizPhase, sessionTitle, currentQuiz, quizResult,
    answerCount, leaderboard, nextQuestionCountdown,
    syncQuizState, lastEventAt
  } = useLessonSocket();

  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  // ─── Reset local state on new question ────────────
  useEffect(() => {
    if (quizPhase === "QUESTION_ACTIVE" && currentQuiz) {
      const startTime = currentQuiz.startedAt ? new Date(currentQuiz.startedAt).getTime() : Date.now();
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const remaining = Math.max(0, currentQuiz.duration - elapsed);

      setTimeLeft(remaining);
      setHasSubmitted(false);
      setSelectedAnswer(null);
      setIsMinimized(false);
      setShowLeaderboard(false);
    }
  }, [quizPhase, currentQuiz]);

  // ─── Timer countdown ──────────────────────────────
  useEffect(() => {
    if (quizPhase !== "QUESTION_ACTIVE" || timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) { clearInterval(timer); return 0; }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [quizPhase, timeLeft]);

  // ─── Submit answer ────────────────────────────────
  const handleSubmit = async () => {
    if (!selectedAnswer || !currentQuiz || hasSubmitted) return;
    setHasSubmitted(true);

    try {
      const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          query: `mutation SubmitLiveQuizAnswer($input: SubmitLiveQuizAnswerInput!) { submitLiveQuizAnswer(input: $input) }`,
          variables: { input: { liveQuizId: currentQuiz.id, answer: selectedAnswer } },
        }),
      });

      const result = await response.json();
      if (!result.data?.submitLiveQuizAnswer) {
        if (result.errors) alert(result.errors[0].message);
        setHasSubmitted(false);
      }
    } catch (err) {
      console.error(err);
      setHasSubmitted(false);
    }
  };

  // ─── Derived verdict ──────────────────────────────
  const isCorrect = selectedAnswer && quizResult ? selectedAnswer === quizResult.correctAnswer : null;

  // ─── Don't render if nothing to show ──────────────
  if (quizPhase === "IDLE") return null;

  // ─── Minimized pill ───────────────────────────────
  if (isMinimized) {
    const label = (() => {
      switch (quizPhase) {
        case "SESSION_STARTING": return "Quiz Starting";
        case "QUESTION_ACTIVE": return `Question (${timeLeft}s)`;
        case "ANSWER_LOCKED": return "Waiting for results";
        case "TIME_UP_WAITING": return "Time's up";
        case "SHOWING_VERDICT": return isCorrect ? "✅ Correct!" : "❌ Incorrect";
        case "COUNTDOWN_TO_NEXT": return `Next in ${nextQuestionCountdown}s`;
        case "WAITING_FOR_QUESTION": return "On Hold";
        case "SESSION_ENDED": return "Session Over";
        default: return "Quiz";
      }
    })();

    return (
      <div className="absolute bottom-8 right-8 z-50 pointer-events-auto">
        <button
          onClick={() => setIsMinimized(false)}
          className="bg-black text-white px-6 py-4 rounded-full shadow-2xl font-black uppercase tracking-widest flex items-center space-x-3 hover:scale-105 transition border border-white/20 active:scale-95 text-xs"
        >
          <span className="text-xl">⚡</span>
          <span>{label}</span>
        </button>
      </div>
    );
  }

  // ─── Phase-specific content ───────────────────────
  const renderContent = () => {
    switch (quizPhase) {
      // ── SESSION STARTING ──
      case "SESSION_STARTING":
        return (
          <div className="flex flex-col items-center justify-center text-center space-y-4 py-12">
            <div className="relative">
              <div className="w-16 h-16 bg-purple-500 rounded-full flex items-center justify-center animate-pulse">
                <span className="text-3xl">🎯</span>
              </div>
            </div>
            <h4 className="font-black text-xl text-black">Quiz Session Starting</h4>
            <p className="text-base font-bold text-purple-600">"{sessionTitle}"</p>
            <p className="text-sm text-gray-400">Get ready! The host is about to push the first question...</p>
            <div className="bg-purple-100 px-4 py-2 rounded-full animate-pulse">
              <p className="text-xs font-black text-purple-600 uppercase tracking-widest">Standing By</p>
            </div>
          </div>
        );

      // ── QUESTION ACTIVE ──
      case "QUESTION_ACTIVE":
        if (!currentQuiz) return null;
        return (
          <div className="space-y-6">
            {/* Question Meta */}
            <div className="flex justify-between items-start">
              <div className="bg-purple-100 text-purple-700 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest">
                {currentQuiz.type.replace(/_/g, " ")}
              </div>
              <div className="text-right">
                <p className="text-[10px] font-black text-gray-400 uppercase">Worth</p>
                <p className="text-xl font-black text-black">{currentQuiz.points || 10} pts</p>
              </div>
            </div>

            {/* Question */}
            <h3 className="text-2xl font-black text-black leading-[1.1] tracking-tight">
              {currentQuiz.question}
            </h3>

            {/* Options */}
            <div className="space-y-3">
              {currentQuiz.type === "FILL_IN_THE_BLANK" ? (
                <input
                  disabled={hasSubmitted || timeLeft === 0}
                  className="w-full px-6 py-5 bg-gray-50 border-2 border-gray-200 rounded-3xl text-lg font-bold text-black focus:border-purple-500 outline-none transition disabled:opacity-50"
                  placeholder="Type your answer..."
                  value={selectedAnswer || ""}
                  onChange={(e) => setSelectedAnswer(e.target.value)}
                />
              ) : (
                currentQuiz.options?.map((opt) => (
                  <button
                    key={opt}
                    disabled={hasSubmitted || timeLeft === 0}
                    onClick={() => setSelectedAnswer(opt)}
                    className={`w-full text-left px-6 py-5 rounded-[24px] border-2 transition-all flex justify-between items-center ${
                      selectedAnswer === opt
                        ? "bg-purple-600 border-purple-600 text-white shadow-xl scale-[1.02]"
                        : "bg-white border-gray-100 text-gray-900 hover:border-purple-200"
                    } disabled:opacity-50`}
                  >
                    <span className="font-bold text-lg">{opt}</span>
                    {selectedAnswer === opt && <span className="text-white">✓</span>}
                  </button>
                ))
              )}
            </div>

            {/* Submit or Locked */}
            {!hasSubmitted ? (
              <button
                disabled={!selectedAnswer || timeLeft === 0}
                onClick={handleSubmit}
                className="w-full bg-black text-white py-5 rounded-[30px] font-black text-lg uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition shadow-2xl disabled:bg-gray-200 disabled:text-gray-400"
              >
                Confirm Answer
              </button>
            ) : (
              <div className="bg-green-50 p-5 rounded-[30px] border border-green-100 text-center">
                <p className="text-green-600 font-black uppercase text-xs tracking-widest flex items-center justify-center space-x-2">
                  <span>✨ Answer Locked In</span>
                </p>
                <p className="text-[10px] text-green-500 font-bold mt-1">
                  {answerCount} classmates have responded
                </p>
              </div>
            )}

            {/* Time's up notice */}
            {timeLeft === 0 && !hasSubmitted && (
              <div className="bg-red-50 p-4 rounded-[24px] border border-red-100 text-center">
                <p className="text-red-500 font-black text-sm">⏰ Time's up! Waiting for results...</p>
              </div>
            )}
          </div>
        );

      // ── ANSWER LOCKED (waiting for host to close quiz) ──
      case "ANSWER_LOCKED":
        return (
          <div className="flex flex-col items-center justify-center text-center space-y-4 py-12">
            <div className="bg-green-50 p-8 rounded-full">
              <span className="text-4xl">✅</span>
            </div>
            <h4 className="font-black text-xl text-black">Answer Locked In</h4>
            <p className="text-sm text-gray-400">Waiting for the host to reveal the results...</p>
            <div className="bg-green-100 px-4 py-2 rounded-full">
              <p className="text-xs font-black text-green-600 uppercase tracking-widest">
                {answerCount} responded
              </p>
            </div>
          </div>
        );

      // ── TIME UP WAITING ──
      case "TIME_UP_WAITING":
        return (
          <div className="flex flex-col items-center justify-center text-center space-y-4 py-12">
            <div className="bg-orange-50 p-8 rounded-full">
              <span className="text-4xl">⏰</span>
            </div>
            <h4 className="font-black text-xl text-black">Time's Up!</h4>
            <p className="text-sm text-gray-400">Waiting for the host to reveal results...</p>
          </div>
        );

      // ── SHOWING VERDICT ──
      case "SHOWING_VERDICT":
      case "COUNTDOWN_TO_NEXT":
        if (!quizResult) return null;
        return (
          <div className="space-y-5">
            {/* Verdict Banner */}
            {selectedAnswer ? (
              <div className={`p-5 rounded-[28px] border-2 text-center ${
                isCorrect ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"
              }`}>
                <div className="text-4xl mb-2">{isCorrect ? "🎉" : "😔"}</div>
                <h3 className={`text-2xl font-black italic tracking-tighter ${
                  isCorrect ? "text-green-600" : "text-red-600"
                }`}>
                  {isCorrect ? "CORRECT!" : "INCORRECT"}
                </h3>
                {!isCorrect && (
                  <p className="text-sm text-gray-500 mt-1">
                    Your answer: <span className="font-bold text-red-500">{selectedAnswer}</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="p-5 rounded-[28px] border-2 bg-gray-50 border-gray-200 text-center">
                <div className="text-4xl mb-2">🤷</div>
                <h3 className="text-xl font-black text-gray-500">No Answer Submitted</h3>
              </div>
            )}

            {/* Correct Answer */}
            <div className="bg-gray-50 p-5 rounded-[30px] border border-gray-100 text-center">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Correct Answer</p>
              <p className="text-2xl font-black text-black italic break-words">{quizResult.correctAnswer}</p>
              <div className="flex justify-center space-x-4 text-sm font-bold mt-3">
                <div className="bg-white px-3 py-1.5 rounded-xl shadow-sm">
                  <span className="text-gray-400 mr-1">👥</span>
                  <span className="text-black">{quizResult.totalAnswers} total</span>
                </div>
                <div className="bg-green-50 px-3 py-1.5 rounded-xl shadow-sm text-green-600">
                  <span className="mr-1">🏆</span>
                  <span>{quizResult.correctCount} correct</span>
                </div>
              </div>
            </div>

            {/* Countdown to Next Question */}
            {quizPhase === "COUNTDOWN_TO_NEXT" && nextQuestionCountdown > 0 && (
              <div className="bg-purple-50 p-4 rounded-[24px] border border-purple-100 text-center">
                <p className="text-[10px] font-black text-purple-400 uppercase tracking-widest mb-1">Next Question In</p>
                <p className="text-4xl font-black text-purple-600">{nextQuestionCountdown}<span className="text-lg">s</span></p>
              </div>
            )}

            {/* View Rankings */}
            <button
              onClick={() => setShowLeaderboard(true)}
              className="w-full bg-purple-600 text-white py-4 rounded-[30px] font-black uppercase tracking-widest shadow-xl text-sm"
            >
              View Rankings
            </button>
          </div>
        );

      // ── WAITING FOR QUESTION (on hold) ──
      case "WAITING_FOR_QUESTION":
        return (
          <div className="flex flex-col items-center justify-center text-center space-y-4 py-12">
            <div className="bg-purple-50 p-8 rounded-full">
              <span className="text-4xl">🎯</span>
            </div>
            <h4 className="font-black text-xl text-black">Waiting for Next Question</h4>
            <p className="text-sm text-gray-400">"{sessionTitle}"</p>
            <p className="text-sm text-gray-500">The host will push the next question shortly...</p>
            <div className="bg-purple-100 px-4 py-2 rounded-full animate-pulse">
              <p className="text-xs font-black text-purple-600 uppercase tracking-widest">On Hold</p>
            </div>
            {leaderboard.length > 0 && (
              <button
                onClick={() => setShowLeaderboard(true)}
                className="text-purple-600 font-black text-xs uppercase hover:underline mt-2"
              >
                View Leaderboard →
              </button>
            )}
          </div>
        );

      // ── SESSION ENDED ──
      case "SESSION_ENDED":
        return (
          <div className="flex flex-col items-center justify-center text-center space-y-4 py-8">
            <div className="bg-gray-100 p-8 rounded-full">
              <span className="text-4xl">🏁</span>
            </div>
            <h4 className="font-black text-xl text-black">Quiz Session Ended</h4>
            <p className="text-sm text-gray-400">"{sessionTitle}"</p>
            <p className="text-sm text-gray-500">Great effort! Check your final ranking below.</p>
            <button
              onClick={() => setShowLeaderboard(true)}
              className="w-full bg-black text-white py-4 rounded-[30px] font-black uppercase tracking-widest shadow-xl text-sm"
            >
              View Final Rankings
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  // ─── Leaderboard View ────────────────────────────
  const renderLeaderboard = () => (
    <div className="space-y-5">
      <div className="text-center">
        <h3 className="text-2xl font-black text-black italic tracking-tighter">Standings</h3>
        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Session Rankings</p>
      </div>

      <div className="space-y-3">
        {leaderboard.length === 0 ? (
          <div className="text-center py-16 text-gray-400 italic text-sm">No scores yet!</div>
        ) : (
          leaderboard.map((entry, idx) => (
            <div
              key={entry.userId}
              className={`flex items-center justify-between p-4 rounded-[24px] border transition ${
                idx === 0 ? "bg-yellow-50 border-yellow-200 shadow-md" : "bg-white border-gray-100"
              }`}
            >
              <div className="flex items-center space-x-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-lg ${
                  idx === 0 ? "bg-yellow-400 text-white" : "bg-gray-100 text-gray-400"
                }`}>
                  {entry.rank === 1 ? "🥇" : entry.rank === 2 ? "🥈" : entry.rank === 3 ? "🥉" : entry.rank}
                </div>
                <div>
                  <p className="font-black text-black leading-tight">{entry.userName}</p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase">Participant</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xl font-black text-purple-600 leading-tight">{entry.score}</p>
                <p className="text-[9px] font-black text-gray-300 uppercase">Points</p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Back button */}
      <button
        onClick={() => setShowLeaderboard(false)}
        className="w-full bg-gray-100 text-black py-3 rounded-[24px] font-black uppercase tracking-widest text-xs"
      >
        ← Back to Quiz
      </button>
    </div>
  );

  // ─── Main Render ──────────────────────────────────
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-end p-8 pointer-events-none">
      <div className="w-[420px] max-h-[85vh] bg-white rounded-[36px] shadow-[0_30px_100px_rgba(0,0,0,0.15)] border border-gray-100 overflow-hidden flex flex-col pointer-events-auto">

        {/* Header */}
        <div className="bg-black p-5 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center space-x-3">
            <div className="relative">
              <span className="text-xl">⚡</span>
              <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-black animate-pulse" title="Live Connection" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center space-x-2">
                <h2 className="font-black text-xs tracking-tighter uppercase text-gray-400">Live Quiz</h2>
                <button 
                  onClick={syncQuizState}
                  className="hover:rotate-180 transition-transform duration-500 text-[10px] text-purple-400 font-bold uppercase tracking-widest bg-purple-500/10 px-2 py-0.5 rounded-lg"
                  title="Sync Quiz State"
                >
                  Sync
                </button>
              </div>
              <p className="text-sm font-black text-white truncate max-w-[180px]">
                {quizPhase === "SESSION_STARTING" ? "Starting..." :
                 quizPhase === "SESSION_ENDED" ? "Ended" :
                 quizPhase === "COUNTDOWN_TO_NEXT" ? `Next In ${nextQuestionCountdown}s` :
                 quizPhase === "QUESTION_ACTIVE" ? `${timeLeft}s Left` :
                 sessionTitle || "In Session"}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {/* Timer badge for active questions */}
            {quizPhase === "QUESTION_ACTIVE" && (
              <div className={`px-3 py-1.5 rounded-xl flex items-center ${
                timeLeft < 10 ? "bg-red-500 animate-pulse" : "bg-white/10"
              }`}>
                <span className="text-xs font-black">{timeLeft}s</span>
              </div>
            )}
            {/* Minimize */}
            <button
              onClick={() => setIsMinimized(true)}
              className="bg-white/10 p-2 rounded-xl hover:bg-white/20 transition text-xs font-black"
              title="Minimize"
            >
              —
            </button>
          </div>
        </div>

        {/* Tab Navigator */}
        {leaderboard.length > 0 && (
          <div className="flex bg-gray-50 border-b border-gray-100 p-1 shrink-0">
            <button
              onClick={() => setShowLeaderboard(false)}
              className={`flex-1 py-2.5 text-[10px] font-black uppercase tracking-widest rounded-3xl transition ${
                !showLeaderboard ? "bg-white shadow-sm text-black" : "text-gray-400"
              }`}
            >
              Quiz
            </button>
            <button
              onClick={() => setShowLeaderboard(true)}
              className={`flex-1 py-2.5 text-[10px] font-black uppercase tracking-widest rounded-3xl transition ${
                showLeaderboard ? "bg-white shadow-sm text-black" : "text-gray-400"
              }`}
            >
              Leaderboard
            </button>
          </div>
        )}

        {/* Content */}
        <div className="p-6 flex-1 overflow-y-auto">
          {showLeaderboard ? renderLeaderboard() : renderContent()}
        </div>
      </div>
    </div>
  );
};
