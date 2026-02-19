"use client";

import {
  LiveKitRoom,
  VideoConference,
  RoomAudioRenderer,
} from "@livekit/components-react";
import "@livekit/components-styles";
import { QuizOverlay } from "./QuizOverlay";
import { HostControls } from "./HostControls";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LessonSummaryView } from "./LessonSummaryView";
import { LessonSocketProvider, useLessonSocket } from "../contexts/LessonSocketContext";

interface LiveLessonRoomProps {
  token: string;
  lessonId: string;
  isHost: boolean;
}

export const LiveLessonRoom = ({ token, lessonId, isHost }: LiveLessonRoomProps) => {
  return (
    <LessonSocketProvider lessonId={lessonId}>
      <LiveLessonRoomContent token={token} lessonId={lessonId} isHost={isHost} />
    </LessonSocketProvider>
  );
};

const LiveLessonRoomContent = ({ token, lessonId, isHost }: LiveLessonRoomProps) => {
  const [connect, setConnect] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const router = useRouter();
  const { lessonEnded } = useLessonSocket();

  useEffect(() => {
    // Connect after mount to avoid hydration mismatch
    setConnect(true);
  }, []);

  // Handle participant end-of-lesson
  if (lessonEnded && !isHost) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-950 text-white p-6 text-center">
        <div className="bg-red-500/10 p-4 rounded-full mb-6">🛑</div>
        <h2 className="text-3xl font-black mb-4 tracking-tighter">This lesson has ended.</h2>
        <p className="text-gray-400 mb-8 max-w-md">The host has officially closed the session. You will be redirected back to the dashboard shortly.</p>
        <button 
          onClick={() => router.push("/")}
          className="bg-white text-black px-8 py-3 rounded-full font-black uppercase text-xs"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  // Handle host summary view
  if (showSummary) {
    return <LessonSummaryView lessonId={lessonId} onClose={() => router.push("/")} />;
  }

  if (!token) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-950 text-white">
        <p>Loading lesson token...</p>
      </div>
    );
  }

  return (
    <LiveKitRoom
      video={true}
      audio={true}
      token={token}
      serverUrl={process.env.NEXT_PUBLIC_LIVEKIT_URL}
      data-lk-theme="default"
      style={{ height: "100vh" }}
      connect={connect}
      onDisconnected={() => {
        if (!isHost && !lessonEnded) router.push("/");
      }}
      className="h-screen w-screen relative bg-gray-950"
    >
      {/* Use VideoConference - handles screen sharing, controls, and layouts automatically */}
      <VideoConference />
      
      {/* Quiz Overlay - Only for participants */}
      {!isHost && <QuizOverlay lessonId={lessonId} />}
      
      {/* Host Controls */}
      {isHost && <HostControls lessonId={lessonId} onLessonEnd={() => setShowSummary(true)} />}
      
      {/* Essential Audio Renderer */}
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
};
