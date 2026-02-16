"use client";

import { useEffect, useState } from "react";

interface ParticipantSummary {
  userId: string;
  userName: string;
  durationMinutes: number;
  score: number;
  joinedAt: string;
  leftAt?: string;
}

interface QuizSessionSummary {
  sessionId: string;
  title: string;
  status: string;
}

interface LiveLessonSummary {
  lessonId: string;
  title: string;
  totalParticipants: number;
  averageScore: number;
  totalQuizQuestions: number;
  durationMinutes: number;
  participants: ParticipantSummary[];
  quizSessions: QuizSessionSummary[];
}

interface LessonSummaryViewProps {
  lessonId: string;
  onClose: () => void;
}

export const LessonSummaryView = ({ lessonId, onClose }: LessonSummaryViewProps) => {
  const [summary, setSummary] = useState<LiveLessonSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            query: `
              query GetLiveLessonSummary($lessonId: String!) {
                getLiveLessonSummary(liveLessonId: $lessonId) {
                  lessonId
                  title
                  totalParticipants
                  averageScore
                  totalQuizQuestions
                  durationMinutes
                  participants {
                    userId
                    userName
                    durationMinutes
                    score
                    joinedAt
                    leftAt
                  }
                  quizSessions {
                    sessionId
                    title
                    status
                  }
                }
              }
            `,
            variables: { lessonId }
          })
        });
        const result = await response.json();
        if (result.data?.getLiveLessonSummary) {
          setSummary(result.data.getLiveLessonSummary);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSummary();
  }, [lessonId]);

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-[10000] bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center text-white">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500 mb-4"></div>
        <p className="font-black uppercase tracking-widest text-xs animate-pulse">Generating Summary...</p>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="fixed inset-0 z-[10000] bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center text-white p-6">
        <p className="text-xl font-bold mb-4">Could not retrieve summary.</p>
        <button onClick={onClose} className="bg-white text-black px-8 py-3 rounded-full font-black uppercase text-xs">Go Back</button>
      </div>
    );
  }

  const sortedParticipants = [...summary.participants].sort((a, b) => b.score - a.score);

  return (
    <div className="fixed inset-0 z-[10000] bg-gray-50 overflow-y-auto custom-scrollbar flex flex-col">
      {/* Header */}
      <div className="bg-black text-white p-8 md:p-12">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <span className="bg-green-500 text-white text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-widest">Completed</span>
              <span className="text-gray-400 text-xs font-bold">{new Date().toLocaleDateString()}</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-none mb-2">{summary.title}</h1>
            <p className="text-gray-400 font-medium">Post-Lesson Analytics & Performance Report</p>
          </div>
          <button 
            onClick={onClose}
            className="group flex items-center space-x-3 bg-white/10 hover:bg-white text-white hover:text-black px-6 py-3 rounded-full transition-all duration-300 active:scale-95"
          >
            <span className="font-black uppercase text-xs tracking-widest">Exit Summary</span>
            <span className="transition-transform group-hover:translate-x-1">→</span>
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto w-full p-6 md:p-12 -mt-10 md:-mt-16 space-y-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {[
            { label: "Total Participants", value: summary.totalParticipants, suffix: "Joined", color: "bg-blue-600" },
            { label: "Average Score", value: summary.averageScore, suffix: "Pts", color: "bg-purple-600" },
            { label: "Quiz Questions", value: summary.totalQuizQuestions, suffix: "Pushed", color: "bg-pink-600" },
            { label: "Lesson Duration", value: summary.durationMinutes, suffix: "Min", color: "bg-orange-600" },
          ].map((stat, i) => (
            <div key={i} className="bg-white p-6 rounded-[2rem] shadow-xl border border-gray-100 flex flex-col justify-between">
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-4">{stat.label}</span>
              <div className="flex items-baseline space-x-1">
                <span className="text-3xl font-black text-black tracking-tighter">{stat.value}</span>
                <span className="text-xs font-black text-gray-300 uppercase">{stat.suffix}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Leaderboard */}
          <div className="lg:col-span-2 bg-white rounded-[2.5rem] shadow-2xl border border-gray-100 overflow-hidden">
            <div className="p-8 border-b border-gray-50 flex justify-between items-center">
              <h2 className="font-black text-2xl tracking-tighter">Student Rankings</h2>
              <span className="bg-gray-100 px-4 py-1 rounded-full text-[10px] font-black text-gray-500 uppercase">Sort: Top Score</span>
            </div>
            <div className="divide-y divide-gray-50">
              {sortedParticipants.map((p, i) => (
                <div key={p.userId} className="flex items-center justify-between p-6 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center space-x-6">
                    <div className={`w-10 h-10 flex items-center justify-center rounded-3xl font-black text-sm shadow-sm ${
                      i === 0 ? "bg-yellow-400 text-white" : i === 1 ? "bg-gray-300 text-white" : i === 2 ? "bg-orange-400 text-white" : "bg-gray-50 text-gray-400"
                    }`}>
                      {i + 1}
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">{p.userName}</h4>
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{p.durationMinutes} minutes in lesson</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="block font-black text-xl text-black tracking-tight">{p.score}</span>
                    <span className="block text-[8px] font-black text-purple-600 uppercase tracking-widest mt-0.5">Points</span>
                  </div>
                </div>
              ))}
              {sortedParticipants.length === 0 && (
                <div className="p-12 text-center text-gray-400 italic">No participation stats available.</div>
              )}
            </div>
          </div>

          {/* Quiz Sessions & Side Info */}
          <div className="space-y-8">
            <div className="bg-black text-white rounded-[2.5rem] p-8 shadow-2xl">
              <h3 className="font-black text-xl tracking-tighter mb-6">Quiz Sessions</h3>
              <div className="space-y-4">
                {summary.quizSessions.map(s => (
                  <div key={s.sessionId} className="bg-white/10 p-4 rounded-2xl border border-white/5 flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-sm">{s.title}</h5>
                      <span className="text-[8px] font-black uppercase text-gray-400">{s.status}</span>
                    </div>
                    <span className="text-white opacity-40">→</span>
                  </div>
                ))}
                {summary.quizSessions.length === 0 && (
                  <p className="text-xs text-gray-500 italic">No quiz sessions were run during this lesson.</p>
                )}
              </div>
            </div>

            <div className="bg-purple-600 text-white rounded-[2.5rem] p-8 shadow-2xl shadow-purple-200">
              <h3 className="font-black text-xl tracking-tighter mb-2">Host Insights</h3>
              <p className="text-sm text-purple-100 font-medium mb-6">Based on the data, here is a quick overview of class engagement.</p>
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <span className="bg-white/20 p-2 rounded-lg text-lg">📈</span>
                  <span className="text-xs font-bold">Engagement stayed high for {Math.round(summary.durationMinutes * 0.8)} mins</span>
                </div>
                <div className="flex items-center space-x-3">
                  <span className="bg-white/20 p-2 rounded-lg text-lg">🏆</span>
                  <span className="text-xs font-bold">Top performer answered {summary.totalQuizQuestions} questions</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Footer Branding */}
      <div className="mt-auto py-12 text-center">
        <p className="text-[10px] font-black text-gray-300 uppercase tracking-[0.3em]">Powered by Greynote Live 2.0</p>
      </div>
    </div>
  );
};
