"use client";

import { useState, useEffect } from "react";
import { useLessonSocket } from "../contexts/LessonSocketContext";

interface HostControlsProps {
  lessonId: string;
  onLessonEnd?: () => void;
}

type QuizType = "OBJECTIVE" | "TRUE_FALSE" | "FILL_IN_THE_BLANK";

export const HostControls = ({ lessonId, onLessonEnd }: HostControlsProps) => {
  const { currentQuiz, quizResult, answerCount, leaderboard, sessionTitle: activeSessionTitle, sessionId: contextSessionId } = useLessonSocket();
  const [isOpen, setIsOpen] = useState(false);
  const [sessionTitle, setSessionTitle] = useState("");
  const [defaultSessionTimer, setDefaultSessionTimer] = useState(30);
  
  // Use contextSessionId as the source of truth for the active session
  const currentSessionId = contextSessionId;
  
  // Sync local sessionTitle with activeSessionTitle when session starts
  useEffect(() => {
    if (activeSessionTitle && !sessionTitle) {
      setSessionTitle(activeSessionTitle);
    }
  }, [activeSessionTitle]);

  // Quiz Form State
  const [type, setType] = useState<QuizType>("OBJECTIVE");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [duration, setDuration] = useState(30);
  const [points, setPoints] = useState(10);

  const [isLoading, setIsLoading] = useState(false);

  // Update options automatically for True/False
  useEffect(() => {
    if (type === "TRUE_FALSE") {
      setOptions(["True", "False"]);
      setCorrectAnswer("True");
    } else if (type === "FILL_IN_THE_BLANK") {
      setOptions([]);
      setCorrectAnswer("");
    } else if (type === "OBJECTIVE") {
      setOptions(["", "", "", ""]);
      setCorrectAnswer("");
    }
  }, [type]);
  
  // Auto-stop logic
  useEffect(() => {
    if (currentQuiz && !quizResult) {
      const startTime = new Date(currentQuiz.startedAt!).getTime();
      const endTime = startTime + currentQuiz.duration * 1000;
      
      const checkAndStop = () => {
        const now = Date.now();
        if (now >= endTime) {
           handleStopQuiz();
           return true; // Stopped
        }
        return false;
      };

      if (checkAndStop()) return;

      const timer = setInterval(() => {
        if (checkAndStop()) {
          clearInterval(timer);
        }
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [currentQuiz?.id, !!quizResult]); // Only re-run when question changes or result appears


  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          query: `
            mutation StartLiveQuizSession($input: StartLiveQuizSessionInput!) {
              startLiveQuizSession(input: $input) {
                id
                title
              }
            }
          `,
          variables: {
            input: { liveLessonId: lessonId, title: sessionTitle, defaultTimer: defaultSessionTimer }
          }
        })
      });
      // The sessionId will be updated via the socket "session:started" event
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePushQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          query: `
            mutation PushLiveQuiz($input: PushLiveQuizInput!) {
              pushLiveQuiz(input: $input) {
                id
              }
            }
          `,
          variables: {
            input: {
              liveLessonId: lessonId,
              sessionId: currentSessionId,
              type,
              question,
              options: type === "FILL_IN_THE_BLANK" ? [] : options.filter(o => o.trim()),
              correctAnswer,
              duration,
              points
            }
          }
        })
      });

      const result = await response.json();
      if (result.errors) {
        alert("Error: " + result.errors[0].message);
      } else {
        setQuestion("");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStopQuiz = async () => {
    if (!currentQuiz) return;
    setIsLoading(true);
    try {
      await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          query: `
            mutation CloseLiveQuiz($quizId: String!) {
              closeLiveQuiz(quizId: $quizId) {
                quizId
              }
            }
          `,
          variables: { quizId: currentQuiz.id }
        })
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEndSession = async () => {
    if (!currentSessionId) return;
    if (!confirm("End this quiz session? You can start a new session after. The lesson will continue.")) return;
    
    setIsLoading(true);
    try {
      console.log("🏁 Ending quiz session:", currentSessionId);
      const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          query: `
            mutation EndLiveQuizSession($sessionId: String!) {
              endLiveQuizSession(sessionId: $sessionId)
            }
          `,
          variables: { sessionId: currentSessionId }
        })
      });
      
      const result = await response.json();
      if (result.errors) {
        alert("Error ending session: " + result.errors[0].message);
      } else {
        // Reset local sessionTitle state
        setSessionTitle("");
      }
    } catch (err) {
      console.error("Failed to end session:", err);
      alert("Network error: Failed to end session.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleEndLesson = async () => {
    if (!confirm("Are you sure you want to end the ENTIRE lesson? This will disconnect all participants and show the final summary.")) return;
    
    setIsLoading(true);
    try {
      const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          query: `
            mutation EndLiveLesson($lessonId: String!) {
              endLiveLesson(liveLessonId: $lessonId)
            }
          `,
          variables: { lessonId }
        })
      });
      const result = await response.json();
      if (result.data?.endLiveLesson) {
        if (onLessonEnd) onLessonEnd();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const inputClasses = "w-full px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm text-black focus:ring-2 focus:ring-purple-500 outline-none transition";
  const labelClasses = "block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2";

  return (
    <div className="absolute top-4 left-4 z-[9999] flex flex-col space-y-3 pointer-events-auto">
      {/* 1. Host Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="bg-black/90 backdrop-blur text-white px-6 py-3 rounded-full shadow-2xl font-black flex items-center space-x-3 border border-white/20 hover:scale-105 transition active:scale-95"
      >
        <span className="text-lg">🛠️</span>
        <span className="uppercase tracking-tighter">Host Dashboard</span>
        {currentQuiz && (
           <span className="flex h-3 w-3 relative">
             <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
             <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
           </span>
        )}
      </button>

      {/* 2. Side Dashboard */}
      {isOpen && (
        <div className="w-[420px] bg-white rounded-3xl p-6 shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-gray-100 flex flex-col animate-in slide-in-from-left duration-300 max-h-[85vh] overflow-y-auto custom-scrollbar">
           
           {/* Always visible: End Lesson Button */}
           <div className="mb-6 pb-4 border-b border-gray-100">
             <button
               onClick={handleEndLesson}
               disabled={isLoading}
               className="w-full bg-red-50 text-red-600 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all border border-red-100"
             >
               {isLoading ? "ENDING..." : "🛑 End Whole Lesson"}
             </button>
           </div>

           {!currentSessionId ? (
              <div className="space-y-6">
                 <div className="flex justify-between items-center">
                   <h3 className="font-black text-2xl text-black tracking-tighter">Start a Quiz</h3>
                   <button onClick={() => setIsOpen(false)} className="bg-gray-100 p-2 rounded-full text-gray-500 hover:text-black transition">✕</button>
                 </div>
                 <p className="text-gray-500 text-sm">Group your questions into a session with a persistent leaderboard.</p>
                 <form onSubmit={handleStartSession} className="space-y-4">
                   <input
                     className={inputClasses}
                     placeholder="e.g. Weekly Math Challenge"
                     value={sessionTitle}
                     onChange={(e) => setSessionTitle(e.target.value)}
                     required
                   />
                   <div>
                     <label className={labelClasses}>Default Timer (sec)</label>
                     <input
                       type="number"
                       className={inputClasses}
                       value={defaultSessionTimer}
                       onChange={(e) => {
                         const val = Number(e.target.value);
                         setDefaultSessionTimer(val);
                         setDuration(val);
                       }}
                       min="10"
                       max="300"
                     />
                   </div>
                   <button
                     type="submit"
                     disabled={isLoading}
                     className="w-full bg-black text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-gray-800 transition shadow-xl"
                   >
                     {isLoading ? "Starting..." : "Begin Session"}
                   </button>
                 </form>
              </div>
           ) : (
             <div className="space-y-8 h-full flex flex-col">
                <div className="flex-1 space-y-8">
                  {/* Session Header */}
                  <div className="flex justify-between items-start">
                    <div>
                        <h3 className="font-black text-xl text-black tracking-tighter">{activeSessionTitle || sessionTitle}</h3>
                        <p className="text-[10px] font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full inline-block mt-1 uppercase">Session in progress</p>
                    </div>
                    <button onClick={handleEndSession} className="text-orange-500 text-xs font-black uppercase hover:underline">End Quiz Session</button>
                  </div>

                  {/* Question Creation */}
                  <div className="bg-gray-50 p-5 rounded-2xl border border-gray-100">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-4">
                      New Question
                    </h4>
                    <form onSubmit={handlePushQuiz} className="space-y-4">
                        <div className="flex space-x-2">
                          {(["OBJECTIVE" , "TRUE_FALSE", "FILL_IN_THE_BLANK"] as const).map(t => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setType(t)}
                              className={`flex-1 py-2 rounded-xl text-[9px] font-black uppercase transition-all border ${
                                type === t ? "bg-purple-600 border-purple-600 text-white" : "bg-white border-gray-200 text-gray-400 hover:border-purple-300"
                              }`}
                            >
                              {t.split("_")[0]}
                            </button>
                          ))}
                        </div>

                        <textarea
                          className={`${inputClasses} min-h-[60px] resize-none`}
                          value={question}
                          onChange={(e) => setQuestion(e.target.value)}
                          required
                          placeholder="What's the question?"
                        />

                        {type === "OBJECTIVE" && (
                          <div className="grid grid-cols-2 gap-2">
                            {options.map((opt, idx) => (
                              <input
                                key={idx}
                                className={inputClasses}
                                value={opt}
                                onChange={(e) => {
                                  const n = [...options];
                                  n[idx] = e.target.value;
                                  setOptions(n);
                                }}
                                placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                                required={idx < 2}
                              />
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-3 gap-3">
                          <div className="col-span-2">
                            <label className={labelClasses}>Correct Answer</label>
                            {type === "FILL_IN_THE_BLANK" ? (
                              <input className={inputClasses} value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} required />
                            ) : (
                              <select className={inputClasses} value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} required>
                                <option value="">Select...</option>
                                {options.filter(o => o.trim()).map((o, i) => (
                                  <option key={i} value={o}>{o}</option>
                                ))}
                              </select>
                            )}
                          </div>
                          <div>
                            <label className={labelClasses}>Points</label>
                            <input type="number" className={inputClasses} value={points} onChange={(e) => setPoints(Number(e.target.value))} min="5" max="100" />
                          </div>
                          <div>
                            <label className={labelClasses}>Timer (sec)</label>
                            <input type="number" className={inputClasses} value={duration} onChange={(e) => setDuration(Number(e.target.value))} min="5" max="3600" />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={isLoading}
                          className="w-full bg-purple-600 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-purple-700 transition shadow-xl disabled:opacity-50"
                        >
                          {isLoading ? "Pushing..." : "🚀 Push to Class"}
                        </button>
                    </form>
                  </div>

                  {/* Session Leaderboard */}
                  <div>
                    <div className="flex justify-between items-center mb-4">
                        <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400">Class Leaderboard</h4>
                        <span className="text-xs font-bold text-gray-900">{leaderboard.length} Participating</span>
                    </div>
                    <div className="space-y-2">
                        {leaderboard.length === 0 ? (
                          <p className="text-xs text-center py-8 text-gray-400 italic">No responses yet. Push a question for the class!</p>
                        ) : (
                          leaderboard.slice(0, 5).map((entry: any, idx: number) => (
                            <div key={entry.userId} className="flex items-center justify-between bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
                              <div className="flex items-center space-x-3">
                                  <span className={`text-xs font-black w-6 h-6 flex items-center justify-center rounded-full ${idx === 0 ? "bg-yellow-400 text-white" : "bg-gray-100 text-gray-400"}`}>
                                    {entry.rank}
                                  </span>
                                  <span className="text-sm font-bold text-gray-900">{entry.userName}</span>
                              </div>
                              <span className="font-black text-purple-600">{entry.score} pts</span>
                            </div>
                          ))
                        )}
                    </div>
                  </div>
                </div>

                {/* Active Question Control */}
                {currentQuiz && (
                  <div className="mt-8 pt-6 border-t border-gray-100">
                    {!quizResult ? (
                      <button
                        onClick={handleStopQuiz}
                        disabled={isLoading}
                        className="w-full bg-red-600 hover:bg-red-700 text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest transition shadow-2xl active:scale-95 flex items-center justify-center space-x-3"
                      >
                        <span className="animate-pulse">🛑</span>
                        <span>{isLoading ? "Stopping..." : `Stop "${currentQuiz.question}"`}</span>
                        <span className="bg-white/20 px-2 py-0.5 rounded text-[10px]">{answerCount} Rsp</span>
                      </button>
                    ) : (
                      <div className="space-y-3">
                         <div className="bg-green-50 p-4 rounded-2xl border border-green-100 flex items-center justify-between">
                            <span className="text-green-600 font-black text-[10px] uppercase tracking-widest">Question Ended</span>
                            <span className="text-green-700 font-bold text-xs">{quizResult.correctCount} / {quizResult.totalAnswers} Correct</span>
                         </div>
                      </div>
                    )}
                  </div>
                )}
                {/* End Lesson Button */}
                <div className="mt-auto pt-6 border-t border-gray-100">
                  <button
                    onClick={handleEndLesson}
                    disabled={isLoading}
                    className="w-full bg-red-50 text-red-600 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all border border-red-100"
                  >
                    {isLoading ? "ENDING..." : "🛑 End Whole Lesson"}
                  </button>
                </div>
             </div>
           )}
        </div>
      )}
    </div>
  );
};
