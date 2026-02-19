"use client";

import { useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";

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

export const useSocket = (lessonId: string) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [currentQuiz, setCurrentQuiz] = useState<Quiz | null>(null);
  const [quizResult, setQuizResult] = useState<QuizResult | null>(null);
  const [answerCount, setAnswerCount] = useState<number>(0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lessonEnded, setLessonEnded] = useState(false);
  const [sessionActive, setSessionActive] = useState(false);
  const [sessionTitle, setSessionTitle] = useState<string>("");
  const [nextQuestionCountdown, setNextQuestionCountdown] = useState<number>(0);
  
  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001";
    const socketUrl = apiUrl.replace("/graphql", ""); 

    const socketInstance = io(socketUrl, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    socketInstance.on("connect", () => {
      console.log("Connected to socket:", socketInstance.id);
      socketInstance.emit("join-lesson", lessonId);
    });

    socketInstance.on("session:started", (data: { sessionId: string; title: string }) => {
      console.log("Session started:", data);
      setSessionActive(true);
      setSessionTitle(data.title);
    });

    socketInstance.on("quiz:countdown", (data: { seconds: number; nextQuestionPreview: string }) => {
      setNextQuestionCountdown(data.seconds);
    });

    socketInstance.on("quiz:question", (quiz: Quiz) => {
      console.log("Received active quiz:", quiz);
      setCurrentQuiz(quiz);
      setQuizResult(null);
      setAnswerCount(0);
      setSessionActive(true);
      setNextQuestionCountdown(0);
    });

    socketInstance.on("quiz:answer_update", (data: { quizId: string; answerCount: number }) => {
      setAnswerCount(data.answerCount);
    });

    socketInstance.on("quiz:leaderboard_update", (data: { sessionId: string; leaderboard: LeaderboardEntry[] }) => {
      setLeaderboard(data.leaderboard);
    });

    socketInstance.on("quiz:results", (results: QuizResult) => {
      console.log("Quiz results received:", results);
      setQuizResult(results);
      if (results.leaderboard) setLeaderboard(results.leaderboard);
    });

    socketInstance.on("session:ended", (data: { sessionId: string; leaderboard: LeaderboardEntry[] }) => {
       console.log("Session ended:", data);
       setLeaderboard(data.leaderboard);
       setCurrentQuiz(null);
       setQuizResult(null);
       setSessionActive(false);
       setSessionTitle("");
    });

    socketInstance.on("quiz:session_closed", (data: { sessionId: string; leaderboard: LeaderboardEntry[] }) => {
       setLeaderboard(data.leaderboard);
    });

    socketInstance.on("lesson:ended", () => {
       setLessonEnded(true);
       setCurrentQuiz(null);
       setQuizResult(null);
       setSessionActive(false);
       setSessionTitle("");
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, [lessonId]);

  return { socket, currentQuiz, quizResult, answerCount, leaderboard, lessonEnded, sessionActive, sessionTitle, nextQuestionCountdown };
};
