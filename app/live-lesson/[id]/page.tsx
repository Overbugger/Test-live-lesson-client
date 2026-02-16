"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { LiveLessonRoom } from "../../../components/LiveLessonRoom";

interface LessonInfo {
  id: string;
  status: string;
  isHost: boolean;
  title: string;
}

export default function LiveLessonPage() {
  const params = useParams();
  const router = useRouter();
  const lessonId = params.id as string;
  
  const [token, setToken] = useState("");
  const [isHost, setIsHost] = useState(false);
  const [lessonInfo, setLessonInfo] = useState<LessonInfo | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [debugInfo, setDebugInfo] = useState("");

  // 1. Fetch Lesson Info and Host Status on mount
  useEffect(() => {
    const fetchInfo = async () => {
      try {
        const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            query: `
              query GetLiveLessonInfo($id: String!) {
                getLiveLesson(id: $id) {
                  id
                  status
                  content {
                    title
                    creator { userId }
                  }
                }
                creator { creator { userId } errors { message } }
                me { admin { userId } errors { message } }
                parent { parent { userId } errors { message } }
              }
            `,
            variables: { id: lessonId }
          })
        });

        const result = await response.json();
        const lesson = result.data?.getLiveLesson;
        
        if (!lesson) {
          setError("Lesson not found in database");
          return;
        }

        // Pick up ANY valid user ID from the three queries
        const creatorId = result.data?.creator?.creator?.userId;
        const adminId = result.data?.me?.admin?.userId;
        const parentId = result.data?.parent?.parent?.userId;
        
        const currentUserId = creatorId || adminId || parentId;
        const lessonCreatorId = lesson.content.creator.userId;
        
        const host = !!currentUserId && lessonCreatorId === currentUserId;
        const status = (lesson.status || "").toLowerCase();
        
        // For debugging if button doesn't show
        setDebugInfo(`User: ${currentUserId || "None"} | Host: ${lessonCreatorId} | Status: ${status}`);

        setLessonInfo({
          id: lesson.id,
          status: status,
          isHost: host,
          title: lesson.content.title
        });
        setIsHost(host);

      } catch (err) {
        console.error(err);
        setError("Failed to connect to backend");
      } finally {
        setIsLoading(false);
      }
    };

    fetchInfo();
  }, [lessonId]);

  const handleAction = async (isStart: boolean) => {
    setActionLoading(true);
    setError("");

    const mutation = isStart ? `
      mutation StartLiveLesson($liveLessonId: String!) {
        startLiveLesson(liveLessonId: $liveLessonId) {
          token
          isHost
        }
      }
    ` : `
      mutation JoinLiveLesson($liveLessonId: String!) {
        joinLiveLesson(liveLessonId: $liveLessonId) {
          token
          isHost
        }
      }
    `;

    try {
      const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          query: mutation,
          variables: { liveLessonId: lessonId }
        })
      });

      const result = await response.json();
      const data = isStart ? result.data?.startLiveLesson : result.data?.joinLiveLesson;

      if (result.errors) {
        setError(result.errors[0].message);
      } else if (data) {
        setToken(data.token);
        setIsHost(data.isHost || false);
      } else {
        setError("Mutation failed: No data returned");
      }
    } catch (err) {
      setError("Failed to execute action");
    } finally {
      setActionLoading(false);
    }
  };

  if (token) {
    return <LiveLessonRoom token={token} lessonId={lessonId} isHost={isHost} />;
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-8">
        {isLoading ? (
          <div className="text-center py-10 text-black">
            <span className="w-8 h-8 border-4 border-gray-200 border-t-blue-600 rounded-full animate-spin inline-block"></span>
            <p className="mt-4 text-gray-500 font-medium">Checking lesson status...</p>
          </div>
        ) : (
          <div className="text-black">
            <h1 className="text-2xl font-bold text-gray-900 mb-2 truncate text-center">
              {lessonInfo?.title || "Live Lesson"}
            </h1>
            <p className="text-center text-gray-500 text-sm mb-6">
              Status: <span className="font-bold uppercase text-blue-600">{lessonInfo?.status}</span>
            </p>
            
            <div className="space-y-4">
              {error && (
                <div className="bg-red-50 p-4 rounded-lg text-sm text-red-600 border border-red-100 mb-4">
                  {error}
                </div>
              )}

              {/* Debug Section */}
              <div className="bg-gray-50 p-3 rounded text-[10px] font-mono text-gray-400 border border-gray-100 mb-4 break-all">
                  DEBUG: {debugInfo}
              </div>

              {/* Conditional Buttons */}
              {lessonInfo?.status === "scheduled" && isHost && (
                <button
                  onClick={() => handleAction(true)}
                  disabled={actionLoading}
                  className="w-full bg-green-600 text-white py-4 rounded-xl font-bold hover:bg-green-700 transition shadow-lg flex items-center justify-center active:scale-95 transform"
                >
                  {actionLoading ? "Starting..." : "🚀 Start Live Lesson"}
                </button>
              )}

              {lessonInfo?.status === "live" && (
                <button
                  onClick={() => handleAction(false)}
                  disabled={actionLoading}
                  className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold hover:bg-blue-700 transition shadow-lg flex items-center justify-center active:scale-95 transform"
                >
                  {actionLoading ? "Joining..." : "Join Meeting"}
                </button>
              )}

              {!isHost && lessonInfo?.status === "scheduled" && (
                <div className="text-center p-6 bg-gray-50 rounded-xl border border-gray-100">
                  <p className="text-gray-600 font-medium italic">Hold tight! The host hasn't started the lesson yet.</p>
                  <button 
                    onClick={() => window.location.reload()}
                    className="mt-4 text-blue-600 font-bold text-sm hover:underline"
                  >
                    Refresh Status
                  </button>
                </div>
              )}

              {lessonInfo?.status === "ended" && (
                <div className="text-center p-6 bg-red-50 rounded-xl border border-red-100">
                  <p className="text-red-600 font-bold">This lesson has ended.</p>
                </div>
              )}

              <button
                onClick={() => router.push("/")}
                className="w-full text-gray-400 font-medium text-sm hover:text-gray-600 pt-4"
              >
                &lsaquo; Back to Dashboard
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
