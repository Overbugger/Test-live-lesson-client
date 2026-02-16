"use client";

import { useState, useEffect, useRef } from "react";
import { useSocket } from "../hooks/useSocket";

interface QuizOverlayProps {
  lessonId: string;
}

export const QuizOverlay = ({ lessonId }: QuizOverlayProps) => {
  const { currentQuiz, quizResult, answerCount, leaderboard } = useSocket(lessonId);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  
  // Track if we should show the question tab
  const [showQuestionTab, setShowQuestionTab] = useState(true);
  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Sync Timer and Reset State on New Quiz
  useEffect(() => {
    if (currentQuiz) {
      const startTime = new Date(currentQuiz.startedAt!).getTime();
      const now = Date.now();
      const elapsed = Math.floor((now - startTime) / 1000);
      const remaining = Math.max(0, currentQuiz.duration - elapsed);
      
      setTimeLeft(remaining);
      setHasSubmitted(false);
      setSelectedAnswer(null);
      setShowLeaderboard(false);
      setIsMinimized(false);
      setShowQuestionTab(true);

      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    }
  }, [currentQuiz]);

  // Timer Logic
  useEffect(() => {
    if (timeLeft > 0 && currentQuiz && !quizResult) {
      const timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
             clearInterval(timer);
             // Auto-minimize or transition when timer ends if hasn't submitted
             if (!hasSubmitted) {
                hideTimeoutRef.current = setTimeout(() => setShowQuestionTab(false), 3000);
             }
             return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [timeLeft, currentQuiz, quizResult, hasSubmitted]);

  // Handle automatic tab disappearance after submission
  useEffect(() => {
    if (hasSubmitted) {
      hideTimeoutRef.current = setTimeout(() => {
        setShowQuestionTab(false);
        // If there's no result yet, maybe minimize too
        if (!quizResult) {
           setIsMinimized(true);
        }
      }, 5000); // 5 seconds of "Success" message
    }
    return () => {
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };
  }, [hasSubmitted, quizResult]);

  const handleSubmit = async () => {
    if (!selectedAnswer || !currentQuiz || hasSubmitted) return;

    setHasSubmitted(true); // Immediate lock
    try {
      const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          query: `
            mutation SubmitLiveQuizAnswer($input: SubmitLiveQuizAnswerInput!) {
              submitLiveQuizAnswer(input: $input)
            }
          `,
          variables: {
            input: {
              liveQuizId: currentQuiz.id,
              answer: selectedAnswer
            }
          }
        })
      });

      const result = await response.json();
      if (!result.data?.submitLiveQuizAnswer) {
        if (result.errors) {
          alert(result.errors[0].message);
        }
        setHasSubmitted(false); // Re-enable if server rejected
      }
    } catch (err) {
      console.error(err);
      setHasSubmitted(false);
    }
  };

  if (!currentQuiz && !quizResult) return null;

  // Minimizable View
  if (isMinimized) {
    return (
      <div className="absolute bottom-8 right-8 z-50 pointer-events-auto">
        <button
          onClick={() => setIsMinimized(false)}
          className="bg-black text-white px-6 py-4 rounded-full shadow-2xl font-black uppercase tracking-widest flex items-center space-x-3 hover:scale-105 transition border border-white/20 active:scale-95"
        >
          <span className="text-xl">📊</span>
          <span>{currentQuiz ? "Quiz Active" : "View Results"}</span>
          {currentQuiz && (
             <span className="bg-purple-500 text-[10px] px-2 py-0.5 rounded-full">{timeLeft}s</span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-end p-8 pointer-events-none">
      <div className="w-[450px] bg-white rounded-[40px] shadow-[0_30px_100px_rgba(0,0,0,0.15)] border border-gray-100 overflow-hidden flex flex-col pointer-events-auto animate-in slide-in-from-right duration-500">
        
        {/* Header */}
        <div className="bg-black p-6 text-white flex justify-between items-center">
           <div className="flex items-center space-x-3">
              <span className="text-2xl">⚡</span>
              <div className="leading-tight">
                 <h2 className="font-black text-lg tracking-tighter uppercase">Live Quiz</h2>
                 <p className="text-[9px] font-bold text-gray-400 tracking-widest uppercase">Classroom Session</p>
              </div>
           </div>
           <div className="flex items-center space-x-3">
              {currentQuiz && !quizResult && (
                <div className={`px-3 py-1.5 rounded-xl flex items-center space-x-3 ${timeLeft < 10 ? "bg-red-500 animate-pulse" : "bg-white/10"}`}>
                   <span className="text-xs font-black">{timeLeft}s</span>
                </div>
              )}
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
        {(quizResult || leaderboard.length > 0) && (
          <div className="flex bg-gray-50 border-b border-gray-100 p-1">
             <button
               onClick={() => { setShowLeaderboard(false); setShowQuestionTab(true); }}
               className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-3xl transition ${!showLeaderboard ? "bg-white shadow-sm text-black" : "text-gray-400"}`}
             >
               Question
             </button>
             <button
               onClick={() => setShowLeaderboard(true)}
               className={`flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-3xl transition ${showLeaderboard ? "bg-white shadow-sm text-black" : "text-gray-400"}`}
             >
               Leaderboard
             </button>
          </div>
        )}

        {/* Content */}
        <div className="p-8 flex-1 overflow-y-auto min-h-[400px]">
          {!showLeaderboard ? (
            <>
              {currentQuiz && showQuestionTab && (
                <div className="space-y-8 animate-in fade-in duration-300">
                   <div className="flex justify-between items-start">
                      <div className="bg-purple-100 text-purple-700 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest">
                         {currentQuiz.type.replace(/_/g, " ")}
                      </div>
                      <div className="text-right">
                         <p className="text-[10px] font-black text-gray-400 uppercase">Worth</p>
                         <p className="text-xl font-black text-black">{currentQuiz.points || 10} pts</p>
                      </div>
                   </div>

                   <h3 className="text-2xl font-black text-black leading-[1.1] tracking-tight">
                     {currentQuiz.question}
                   </h3>

                   <div className="space-y-3">
                     {currentQuiz.type === "FILL_IN_THE_BLANK" ? (
                        <div className="space-y-4">
                           <input
                             disabled={hasSubmitted || timeLeft === 0}
                             className="w-full px-6 py-5 bg-gray-50 border-2 border-gray-200 rounded-3xl text-lg font-bold text-black focus:border-purple-500 outline-none transition disabled:opacity-50"
                             placeholder="Type your answer..."
                             value={selectedAnswer || ""}
                             onChange={(e) => setSelectedAnswer(e.target.value)}
                           />
                        </div>
                     ) : (
                        currentQuiz.options?.map((opt) => (
                          <button
                            key={opt}
                            disabled={hasSubmitted || timeLeft === 0}
                            onClick={() => setSelectedAnswer(opt)}
                            className={`w-full text-left px-6 py-5 rounded-[24px] border-2 transition-all flex justify-between items-center group ${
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

                   {!hasSubmitted ? (
                     <button
                       disabled={!selectedAnswer || timeLeft === 0 || hasSubmitted}
                       onClick={handleSubmit}
                       className="w-full bg-black text-white py-6 rounded-[30px] font-black text-lg uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition shadow-2xl disabled:bg-gray-200 disabled:text-gray-400"
                     >
                       Confirm Answer
                     </button>
                   ) : (
                     <div className="bg-green-50 p-6 rounded-[30px] border border-green-100 text-center animate-bounce">
                        <p className="text-green-600 font-black uppercase text-xs tracking-widest flex items-center justify-center space-x-2">
                           <span>✨ Answer Locked In</span>
                        </p>
                        <p className="text-[10px] text-green-500 font-bold mt-1">{answerCount} classmates have responded</p>
                     </div>
                   )}
                </div>
              )}

              {quizResult && !currentQuiz && showQuestionTab && (
                <div className="text-center space-y-8 animate-in zoom-in duration-500">
                   <div className="relative">
                      <div className="w-24 h-24 bg-yellow-400 rounded-3xl rotate-12 absolute -top-4 -left-4 -z-10 opacity-20"></div>
                      <h2 className="text-4xl font-black text-black italic tracking-tighter">TIME UP!</h2>
                   </div>

                   <div className="bg-gray-50 p-8 rounded-[40px] border border-gray-100">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Correct Answer</p>
                      <p className="text-4xl font-black text-black italic mb-6 break-words">{quizResult.correctAnswer}</p>
                      
                      <div className="flex justify-center space-x-6 text-sm font-bold">
                         <div className="bg-white px-5 py-3 rounded-2xl shadow-sm">
                            <span className="text-gray-400 mr-2">👥</span>
                            <span className="text-black">{quizResult.totalAnswers} total</span>
                         </div>
                         <div className="bg-green-50 px-5 py-3 rounded-2xl shadow-sm text-green-600">
                            <span className="mr-2">🏆</span>
                            <span>{quizResult.correctCount} correct</span>
                         </div>
                      </div>
                   </div>

                   <div className="flex flex-col space-y-3">
                     <button
                       onClick={() => setShowLeaderboard(true)}
                       className="w-full bg-purple-600 text-white py-5 rounded-[30px] font-black uppercase tracking-widest shadow-xl"
                     >
                       View Rankings
                     </button>
                    </div>
                </div>
              )}

              {(!showQuestionTab || (hasSubmitted && !quizResult)) && (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-12">
                   <div className="bg-gray-50 p-8 rounded-full">
                      <span className="text-4xl">⏳</span>
                   </div>
                   <div>
                      <h4 className="font-black text-xl text-black">Waiting for Results</h4>
                      <p className="text-sm text-gray-400">Great job! The host will share the results shortly.</p>
                   </div>
                   <button 
                      onClick={() => setShowLeaderboard(true)}
                      className="text-purple-600 font-black text-xs uppercase hover:underline"
                   >
                     Checkout Leaderboard →
                   </button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-6 animate-in slide-in-from-bottom duration-300">
               <div className="text-center">
                  <h3 className="text-3xl font-black text-black italic tracking-tighter">Standings</h3>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Session Rankings</p>
               </div>

               <div className="space-y-3">
                  {leaderboard.length === 0 ? (
                    <div className="text-center py-20 text-gray-400 italic text-sm">No scores yet!</div>
                  ) : (
                    leaderboard.map((entry, idx) => (
                      <div
                        key={entry.userId}
                        className={`flex items-center justify-between p-4 rounded-[28px] border transition ${
                          idx === 0 ? "bg-yellow-50 border-yellow-200 shadow-md" : "bg-white border-gray-100"
                        }`}
                      >
                        <div className="flex items-center space-x-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-lg ${
                            idx === 0 ? "bg-yellow-400 text-white" : "bg-gray-100 text-gray-400"
                          }`}>
                            {entry.rank === 1 ? "🥇" : entry.rank === 2 ? "🥈" : entry.rank === 3 ? "🥉" : entry.rank}
                          </div>
                          <div>
                            <p className="font-black text-black leading-tight text-lg">{entry.userName}</p>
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

               {quizResult && (
                 <p className="text-center text-[10px] font-bold text-gray-400 px-8 italic">
                   Hang tight! The host will push the next question soon.
                 </p>
               )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
