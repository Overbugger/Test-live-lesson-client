"use client";

import { createContext, useContext, useEffect, useState, useRef, ReactNode, useCallback } from "react";
import { io, Socket } from "socket.io-client";

// ─── Types ───────────────────────────────────────────────────────
interface Quiz {
  id: string;
  sessionId?: string;
  type: "OBJECTIVE" | "TRUE_FALSE" | "FILL_IN_THE_BLANK";
  question: string;
  options?: string[];
  duration: number;
  points?: number;
  startedAt?: string | Date;
}

interface LeaderboardEntry {
  userId: string;
  userName: string;
  score: number;
  rank: number;
}

interface QuizResult {
  quizId: string;
  correctAnswer: string;
  optionDistribution?: { option: string; count: number }[];
  leaderboard?: LeaderboardEntry[];
  totalAnswers: number;
  correctCount: number;
}

/**
 * Participant quiz states (state machine):
 * 
 * IDLE → SESSION_STARTING → QUESTION_ACTIVE → ANSWER_LOCKED → SHOWING_VERDICT → ...
 *                                                                    ↓
 *                                              COUNTDOWN_TO_NEXT → QUESTION_ACTIVE (loop)
 *                                                     or
 *                                              WAITING_FOR_QUESTION (on hold)
 *                                                     ↓
 *                                              SESSION_ENDED
 */
type QuizPhase =
  | "IDLE"                   // No session active
  | "SESSION_STARTING"       // Session just started, waiting for first question
  | "QUESTION_ACTIVE"        // Question is live, participant can answer
  | "ANSWER_LOCKED"          // Participant submitted, waiting for results
  | "TIME_UP_WAITING"        // Timer expired without answer, waiting for results
  | "SHOWING_VERDICT"        // Results in, showing correct/incorrect
  | "COUNTDOWN_TO_NEXT"      // Counting down to next question
  | "WAITING_FOR_QUESTION"   // Session active, but no question pending
  | "SESSION_ENDED";         // Session ended

interface LessonSocketState {
  socket: Socket | null;
  // Lesson
  lessonEnded: boolean;
  // Quiz state machine
  quizPhase: QuizPhase;
  sessionTitle: string;
  currentQuiz: Quiz | null;
  quizResult: QuizResult | null;
  answerCount: number;
  leaderboard: LeaderboardEntry[];
  nextQuestionCountdown: number;
  sessionId: string | null;
  syncQuizState: () => void;
  lastEventAt: number;
}

interface LessonSocketContextType extends LessonSocketState {}

const LessonSocketContext = createContext<LessonSocketContextType | null>(null);

export const useLessonSocket = () => {
  const ctx = useContext(LessonSocketContext);
  if (!ctx) throw new Error("useLessonSocket must be used within LessonSocketProvider");
  return ctx;
};

// ─── Provider ────────────────────────────────────────────────────
export const LessonSocketProvider = ({ lessonId, children }: { lessonId: string; children: ReactNode }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [lessonEnded, setLessonEnded] = useState(false);
  const [quizPhase, setQuizPhase] = useState<QuizPhase>("IDLE");
  const [sessionTitle, setSessionTitle] = useState("");
  const [currentQuiz, setCurrentQuiz] = useState<Quiz | null>(null);
  const [quizResult, setQuizResult] = useState<QuizResult | null>(null);
  const [answerCount, setAnswerCount] = useState(0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [nextQuestionCountdown, setNextQuestionCountdown] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [lastEventAt, setLastEventAt] = useState<number>(Date.now());
  const lastTimestampRef = useRef<number>(0);

  const syncQuizState = useCallback(() => {
    if (socket) {
      console.log("🔄 Syncing quiz state...");
      socket.emit("join-lesson", lessonId);
    }
  }, [socket, lessonId]);

  const isNewEvent = useCallback((timestamp?: number) => {
    setLastEventAt(Date.now());
    if (!timestamp) return true;
    if (timestamp > lastTimestampRef.current) {
      lastTimestampRef.current = timestamp;
      return true;
    }
    console.log("⚠️ Ignoring stale event:", timestamp, "current:", lastTimestampRef.current);
    return false;
  }, []);

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001";
    const socketUrl = apiUrl.replace("/graphql", "");

    const s = io(socketUrl, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    s.on("connect", () => {
      console.log("🔌 Socket connected:", s.id);
      s.emit("join-lesson", lessonId);
    });

    s.on("reconnect", () => {
      console.log("🔄 Socket reconnected, syncing...");
      s.emit("join-lesson", lessonId);
    });

    // ── Session lifecycle ──
    s.on("session:started", (data: { sessionId: string; title: string; timestamp?: number }) => {
      if (!isNewEvent(data.timestamp)) return;
      console.log("📢 Session started:", data.title);
      setSessionId(data.sessionId);
      setSessionTitle(data.title);
      setQuizPhase("SESSION_STARTING");
      setQuizResult(null);
      setCurrentQuiz(null);
      setNextQuestionCountdown(0);
    });

    s.on("session:ended", (data: { sessionId: string; leaderboard: LeaderboardEntry[] }) => {
      console.log("🏁 Session ended");
      setLeaderboard(data.leaderboard);
      setCurrentQuiz(null);
      setQuizResult(null);
      setQuizPhase("SESSION_ENDED");
      setNextQuestionCountdown(0);
      setSessionId(null);
    });

    // ── Quiz question lifecycle ──
    s.on("quiz:question", (quiz: Quiz & { timestamp?: number }) => {
      if (!isNewEvent(quiz.timestamp)) return;
      console.log("❓ New question:", quiz.question);
      setCurrentQuiz(quiz);
      setQuizResult(null);
      setAnswerCount(0);
      setNextQuestionCountdown(0);
      setQuizPhase("QUESTION_ACTIVE");
    });

    s.on("quiz:answer_update", (data: { quizId: string; answerCount: number }) => {
      setAnswerCount(data.answerCount);
    });

    s.on("quiz:results", (results: QuizResult & { timestamp?: number }) => {
      if (!isNewEvent(results.timestamp)) return;
      console.log("📊 Results received");
      setQuizResult(results);
      if (results.leaderboard) setLeaderboard(results.leaderboard);
      setQuizPhase("SHOWING_VERDICT");
    });

    s.on("quiz:countdown", (data: { seconds: number; timestamp?: number }) => {
      if (!isNewEvent(data.timestamp)) return;
      setNextQuestionCountdown(data.seconds);
      setQuizPhase("COUNTDOWN_TO_NEXT");
    });

    s.on("quiz:standby", (data?: { sessionId?: string; timestamp?: number }) => {
      if (data && !isNewEvent(data.timestamp)) return;
      console.log("⏸️ Quiz standby");
      setQuizPhase("WAITING_FOR_QUESTION");
      setNextQuestionCountdown(0);
      setQuizResult(null);
      setCurrentQuiz(null);
      if (data?.sessionId) setSessionId(data.sessionId);
    });

    // ── Leaderboard updates ──
    s.on("quiz:leaderboard_update", (data: { sessionId: string; leaderboard: LeaderboardEntry[] }) => {
      setLeaderboard(data.leaderboard);
    });

    s.on("quiz:session_closed", (data: { sessionId: string; leaderboard: LeaderboardEntry[] }) => {
      setLeaderboard(data.leaderboard);
    });

    // ── Lesson ended ──
    s.on("lesson:ended", () => {
      setLessonEnded(true);
      setCurrentQuiz(null);
      setQuizResult(null);
      setQuizPhase("IDLE");
      setSessionId(null);
      setSessionTitle("");
    });

    setSocket(s);
    return () => { s.disconnect(); };
  }, [lessonId]);

  return (
    <LessonSocketContext.Provider value={{
      socket, lessonEnded,
      quizPhase, sessionTitle, currentQuiz, quizResult,
      answerCount, leaderboard, nextQuestionCountdown,
      sessionId, syncQuizState, lastEventAt,
    }}>
      {children}
    </LessonSocketContext.Provider>
  );
};
