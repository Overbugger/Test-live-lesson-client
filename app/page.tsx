"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface LiveLesson {
  id: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  maxParticipants: number;
  status: string;
  participantCount: number;
  content: {
    title: string;
    description: string;
    price: number;
    thumbnailUrl?: string;
    creator: {
      channelName: string;
    };
  };
}

export default function Dashboard() {
  const [lessons, setLessons] = useState<LiveLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);

  let apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql";
  console.log(apiUrl);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const response = await fetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            query: `
              query CheckSession {
                me { admin { firstName lastName role } }
                creator { creator { firstName lastName } }
                parent { parent { firstName lastName role } }
              }
            `,
          }),
        });

        const result = await response.json();
        const data = result.data;

        if (data?.me?.admin) {
          const { firstName, lastName, role } = data.me.admin;
          setUser({ name: `${firstName} ${lastName}`, role });
        } else if (data?.creator?.creator) {
          const { firstName, lastName } = data.creator.creator;
          setUser({ name: `${firstName} ${lastName}`, role: "creator" });
        } else if (data?.parent?.parent) {
          const { firstName, lastName, role } = data.parent.parent;
          setUser({ name: `${firstName} ${lastName}`, role });
        }
      } catch (err) {
        console.error("Session check failed:", err);
      }
    };

    const fetchLessons = async () => {
      try {
        const response = await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            query: `
              query GetAllLiveLessons {
                getAllLiveLessons {
                  id
                  scheduledStartTime
                  scheduledEndTime
                  maxParticipants
                  status
                  participantCount
                  content {
                    title
                    description
                    price
                    thumbnailUrl
                    creator {
                      channelName
                    }
                  }
                }
              }
            `,
          }),
        });

        const result = await response.json();
        if (result.data?.getAllLiveLessons) {
          setLessons(result.data.getAllLiveLessons);
        }
      } catch (err) {
        console.error("Failed to fetch lessons:", err);
      } finally {
        setLoading(false);
      }
    };

    checkSession();
    fetchLessons();
  }, []);

  const handleLogout = async () => {
    // Determine which logout to call? Or just clear session in one go if possible.
    // Usually, the server handles based on session.
    // For this test client, since we have multiple, we can try to call a generic logout if there is one.
    // But each role has its own. Let's just call creator logout as a fallback or a multi-call.
    
    // For simplicity, we just clear cookies by calling one of them (they usually clear the same cookie names)
    try {
      await fetch(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          query: `mutation Logout { logoutCreator }`, // Most resolvers have a logout
        }),
      });
      window.location.reload();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto">
        <header className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Live Lessons</h1>
            <p className="text-gray-500 mt-1">Join an upcoming session or create your own.</p>
          </div>
          <div className="flex items-center space-x-4">
            {user ? (
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <p className="text-sm font-bold text-gray-900">{user.name}</p>
                  <p className="text-xs text-gray-500 capitalize">{user.role}</p>
                </div>
                {user.role === "creator" && (
                   <Link
                      href="/create-lesson"
                      className="bg-black text-white px-6 py-2.5 rounded-lg font-medium hover:bg-gray-800 transition shadow-sm"
                    >
                      Create New Lesson
                    </Link>
                )}
                <button 
                  onClick={handleLogout}
                  className="text-red-600 hover:text-red-800 text-sm font-medium"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-4">
                <Link
                  href="/login"
                  className="bg-black text-white px-6 py-2.5 rounded-lg font-medium hover:bg-gray-800 transition shadow-sm"
                >
                  Login
                </Link>
              </div>
            )}
          </div>
        </header>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white h-64 rounded-xl shadow-sm animate-pulse" />
            ))}
          </div>
        ) : lessons.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl shadow-sm border border-dashed border-gray-300">
            <h3 className="text-lg font-medium text-gray-900">No upcoming lessons</h3>
            <p className="text-gray-500 mt-1 mb-6">Be the first to schedule one!</p>
            <Link
              href="/create-lesson"
              className="text-blue-600 font-medium hover:text-blue-800"
            >
              Schedule a Lesson &rarr;
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {lessons.map((lesson) => (
              <div
                key={lesson.id}
                className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100 hover:shadow-md transition group"
              >
                <div className="h-40 bg-gray-200 relative">
                  {lesson.content.thumbnailUrl ? (
                    <img
                      src={lesson.content.thumbnailUrl}
                      alt={lesson.content.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-purple-100 to-blue-100 text-purple-300 text-4xl">
                      🎥
                    </div>
                  )}
                  <div className={`absolute top-3 right-3 backdrop-blur px-2 py-1 rounded text-xs font-bold uppercase tracking-wide shadow-sm ${
                    lesson.status === 'LIVE' ? 'bg-red-500/90 text-white' :
                    lesson.status === 'ENDED' ? 'bg-gray-500/90 text-white' :
                    'bg-blue-500/90 text-white'
                  }`}>
                    {lesson.status === 'LIVE' ? '🔴 LIVE' : lesson.status === 'ENDED' ? '✓ ENDED' : '📅 UPCOMING'}
                  </div>
                </div>

                <div className="p-5">
                  <div className="flex justify-between items-start mb-2">
                    <h2 className="text-lg font-bold text-gray-900 line-clamp-1 group-hover:text-blue-600 transition">
                      {lesson.content.title}
                    </h2>
                    <span className="text-sm font-semibold text-green-600 bg-green-50 px-2 py-0.5 rounded">
                      {lesson.content.price === 0 ? "Free" : `₦${(lesson.content.price / 100).toLocaleString()}`}
                    </span>
                  </div>

                  <p className="text-gray-500 text-sm line-clamp-2 mb-4 h-10">
                    {lesson.content.description || "No description provided."}
                  </p>

                  <div className="flex flex-col space-y-2 mb-4">
                    <div className="flex items-center text-xs text-gray-500 space-x-1">
                      <span className="mr-1">📅</span>
                      <span>{new Date(lesson.scheduledStartTime).toLocaleDateString()}</span>
                      <span className="mx-1 text-gray-300">|</span>
                      <span>{new Date(lesson.scheduledStartTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      <span className="mx-1 text-gray-300">-</span>
                      <span>{lesson.scheduledEndTime && !isNaN(new Date(lesson.scheduledEndTime).getTime()) ? new Date(lesson.scheduledEndTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Ends Soon"}</span>
                    </div>
                    <div className="flex items-center text-xs text-gray-500">
                      <span className="mr-1">👤</span>
                      <span>{lesson.content.creator.channelName}</span>
                    </div>
                  </div>

                  <Link
                    href={lesson.status === 'ENDED' ? `/lesson/${lesson.id}/summary` : `/live-lesson/${lesson.id}`}
                    className={`block w-full text-center py-2 rounded-lg font-medium transition border ${
                      lesson.status === 'ENDED' 
                        ? 'bg-gray-50 text-gray-700 hover:bg-gray-100 hover:text-gray-900 border-gray-200'
                        : 'bg-blue-600 text-white hover:bg-blue-700 border-blue-600'
                    }`}
                  >
                    {lesson.status === 'ENDED' ? 'View Summary' : 'Join Lesson'}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
