"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";

interface ParticipantSummary {
  userId: string;
  userName: string;
  durationMinutes: number;
  score: number;
}

interface QuizSessionSummary {
  sessionId: string;
  title: string;
  status: string;
  leaderboard: Array<{
    userId: string;
    userName: string;
    score: number;
    rank: number;
  }>;
}

interface LessonSummary {
  lessonId: string;
  title: string;
  totalParticipants: number;
  averageScore: number;
  totalQuizQuestions: number;
  durationMinutes: number;
  participants: ParticipantSummary[];
  quizSessions: QuizSessionSummary[];
}

export default function LessonSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [summary, setSummary] = useState<LessonSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!resolvedParams?.id) return;

    const fetchSummary = async () => {
      try {
        const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            query: `
              query GetLiveLessonSummary($liveLessonId: String!) {
                getLiveLessonSummary(liveLessonId: $liveLessonId) {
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
                  }
                  quizSessions {
                    sessionId
                    title
                    status
                    leaderboard {
                      userId
                      userName
                      score
                      rank
                    }
                  }
                }
              }
            `,
            variables: { liveLessonId: resolvedParams.id }
          })
        });

        const result = await response.json();
        if (result.data?.getLiveLessonSummary) {
          setSummary(result.data.getLiveLessonSummary);
        }
      } catch (err) {
        console.error("Failed to fetch summary:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, [resolvedParams?.id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-500">Loading summary...</p>
        </div>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Summary Not Found</h2>
          <p className="text-gray-500 mb-6">This lesson summary could not be loaded.</p>
          <button
            onClick={() => router.push("/")}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-blue-700"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.push("/")}
            className="text-blue-600 hover:text-blue-800 font-medium mb-4 flex items-center space-x-2"
          >
            <span>←</span>
            <span>Back to Dashboard</span>
          </button>
          <h1 className="text-3xl font-bold text-gray-900">{summary.title}</h1>
          <p className="text-gray-500 mt-1">Lesson Summary & Analytics</p>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">Total Participants</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">{summary.totalParticipants}</p>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">Average Score</p>
            <p className="text-3xl font-bold text-purple-600 mt-2">{summary.averageScore} pts</p>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">Total Questions</p>
            <p className="text-3xl font-bold text-blue-600 mt-2">{summary.totalQuizQuestions}</p>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">Duration</p>
            <p className="text-3xl font-bold text-green-600 mt-2">{summary.durationMinutes} min</p>
          </div>
        </div>

        {/* Quiz Sessions */}
        {summary.quizSessions.length > 0 && (
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Quiz Sessions</h2>
            <div className="space-y-6">
              {summary.quizSessions.map((session) => (
                <div key={session.sessionId} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">{session.title}</h3>
                      <p className="text-sm text-gray-500 mt-1">
                        {session.leaderboard.length} participant{session.leaderboard.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                      session.status === 'closed' ? 'bg-gray-100 text-gray-600' : 'bg-green-100 text-green-600'
                    }`}>
                      {session.status}
                    </span>
                  </div>

                  {/* Session Leaderboard */}
                  {session.leaderboard.length > 0 && (
                    <div>
                      <h4 className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-3">Leaderboard</h4>
                      <div className="space-y-2">
                        {session.leaderboard.slice(0, 10).map((entry) => (
                          <div
                            key={entry.userId}
                            className="flex items-center justify-between bg-gray-50 p-3 rounded-lg"
                          >
                            <div className="flex items-center space-x-3">
                              <span className={`text-sm font-black w-8 h-8 flex items-center justify-center rounded-full ${
                                entry.rank === 1 ? 'bg-yellow-400 text-white' :
                                entry.rank === 2 ? 'bg-gray-300 text-white' :
                                entry.rank === 3 ? 'bg-orange-400 text-white' :
                                'bg-gray-100 text-gray-500'
                              }`}>
                                {entry.rank}
                              </span>
                              <span className="font-medium text-gray-900">{entry.userName}</span>
                            </div>
                            <span className="font-bold text-purple-600">{entry.score} pts</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Participants */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">All Participants</h2>
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Duration
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Total Score
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {summary.participants
                  .sort((a, b) => b.score - a.score)
                  .map((participant) => (
                    <tr key={participant.userId} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {participant.userName}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {participant.durationMinutes} min
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-purple-600">
                        {participant.score} pts
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
