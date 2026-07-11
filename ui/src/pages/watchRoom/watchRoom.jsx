import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import YouTube from "react-youtube";
import socket from "../../api/socket";
import { useNavigate } from "react-router-dom";

function WatchRoom() {
  const { roomId } = useParams();

  // For Cloudinary: HTML video element
  // For YouTube: YouTube player instance
  const playerRef = useRef(null);
  const navigate = useNavigate();

  const [videoUrl, setVideoUrl] = useState("");
  const [videoType, setVideoType] = useState("cloudinary");
  const [isAdmin, setIsAdmin] = useState(false);
  const [memberCount, setMemberCount] = useState(1);

  const [roomVideoState, setRoomVideoState] = useState({
    currentTime: 0,
    isPlaying: false,
  });

  // Stops socket events from sending events back again
  const isSyncingRef = useRef(false);

  const getYouTubeVideoId = (url) => {
    try {
      const parsedUrl = new URL(url);

      if (parsedUrl.hostname.includes("youtu.be")) {
        return parsedUrl.pathname.replace("/", "");
      }

      if (parsedUrl.hostname.includes("youtube.com")) {
        return parsedUrl.searchParams.get("v");
      }

      return "";
    } catch {
      return "";
    }
  };
  const handleLeaveRoom = () => {

    socket.disconnect();


    navigate("/");
  };

  const getCurrentTime = () => {
    const player = playerRef.current;

    if (!player) return 0;

    if (videoType === "youtube") {
      return player.getCurrentTime();
    }

    return player.currentTime;
  };

  const setCurrentTime = (currentTime) => {
    const player = playerRef.current;

    if (!player) return;

    if (videoType === "youtube") {
      player.seekTo(currentTime, true);
      return;
    }

    player.currentTime = currentTime;
  };

  const playVideo = async () => {
    const player = playerRef.current;

    if (!player) return;

    if (videoType === "youtube") {
      player.playVideo();
      return;
    }

    try {
      await player.play();
    } catch (error) {
      console.log("Video play blocked:", error.message);
    }
  };

  const pauseVideo = () => {
    const player = playerRef.current;

    if (!player) return;

    if (videoType === "youtube") {
      player.pauseVideo();
      return;
    }

    player.pause();
  };

  useEffect(() => {
    socket.emit("join-room", { roomId });

    const handleRoomState = (room) => {
      setVideoUrl(room.videoUrl);
      setVideoType(room.videoType || "cloudinary");
      setIsAdmin(room.isAdmin);
      setMemberCount(room.memberCount || 1);
      setControlAllow(room.memberControl || false);

      setRoomVideoState({
        currentTime: room.currentTime || 0,
        isPlaying: room.isPlaying || false,
      });
    };

    const handleSyncPlay = async ({ currentTime }) => {
      isSyncingRef.current = true;

      setCurrentTime(currentTime);
      await playVideo();

      setTimeout(() => {
        isSyncingRef.current = false;
      }, 500);
    };

    const handleSyncPause = ({ currentTime }) => {
      isSyncingRef.current = true;

      setCurrentTime(currentTime);
      pauseVideo();

      setTimeout(() => {
        isSyncingRef.current = false;
      }, 500);
    };

    const handleSyncSeek = ({ currentTime }) => {
      isSyncingRef.current = true;

      setCurrentTime(currentTime);

      setTimeout(() => {
        isSyncingRef.current = false;
      }, 500);
    };

    const handleSyncTimeUpdate = ({ currentTime }) => {
      const player = playerRef.current;

      if (!player) return;

      const localTime = getCurrentTime();

      if (Math.abs(localTime - currentTime) > 1.5) {
        setCurrentTime(currentTime);
      }
    };

    const handleMemberCount = ({ count }) => {
      setMemberCount(count);
    };

    const handleRoomClosed = ({ message }) => {
      alert(message);

      navigate("/");
    };
    const handleMemberControlUpdated = ({ allow }) => {
      setControlAllow(allow);
    };

    socket.on("room-state", handleRoomState);
    socket.on("sync-play", handleSyncPlay);
    socket.on("sync-pause", handleSyncPause);
    socket.on("sync-seek", handleSyncSeek);
    socket.on("sync-time-update", handleSyncTimeUpdate);
    socket.on("member-count", handleMemberCount);
    socket.on("member-control-updated", handleMemberControlUpdated);
    socket.on("room-closed", handleRoomClosed);

    return () => {
      socket.off("room-state", handleRoomState);
      socket.off("sync-play", handleSyncPlay);
      socket.off("sync-pause", handleSyncPause);
      socket.off("sync-seek", handleSyncSeek);
      socket.off("sync-time-update", handleSyncTimeUpdate);
      socket.off("member-count", handleMemberCount);
      socket.off("room-closed", handleRoomClosed);
      socket.off("member-control-updated", handleMemberControlUpdated);
    };
  }, [roomId, videoType]);

  useEffect(() => {
    if (!isAdmin) return;

    const timer = setInterval(() => {
      const player = playerRef.current;

      if (!player) return;

      socket.emit("admin-time-update", {
        roomId,
        currentTime: getCurrentTime(),
      });
    }, 3000);

    return () => clearInterval(timer);
  }, [roomId, isAdmin, videoType]);

  const handleCloudinaryLoadedMetadata = async () => {
    setCurrentTime(roomVideoState.currentTime);

    if (roomVideoState.isPlaying) {
      await playVideo();
    }
  };

  const handleYouTubeReady = async (event) => {
    playerRef.current = event.target;

    setCurrentTime(roomVideoState.currentTime);

    if (roomVideoState.isPlaying) {
      await playVideo();
    }
  };

  const handleAdminPlay = () => {
    if ((!isAdmin && !controlAllow) || isSyncingRef.current) return;

    socket.emit("admin-play", {
      roomId,
      currentTime: getCurrentTime(),
    });
  };

  const handleAdminPause = () => {

    if ((!isAdmin && !controlAllow) || isSyncingRef.current) return;

    socket.emit("admin-pause", {
      roomId,
      currentTime: getCurrentTime(),
    });
  };

  const handleAdminSeek = () => {
    if (!isAdmin || isSyncingRef.current) return;

    socket.emit("admin-seek", {
      roomId,
      currentTime: getCurrentTime(),
    });
  };

  const handleYouTubeStateChange = (event) => {
    if ((!isAdmin && !controlAllow) || isSyncingRef.current) return;

    const currentTime = event.target.getCurrentTime();

    // YouTube state 1 = playing
    if (event.data === 1) {
      socket.emit("admin-play", {
        roomId,
        currentTime,
      });
    }

    // YouTube state 2 = paused
    if (event.data === 2) {
      socket.emit("admin-pause", {
        roomId,
        currentTime,
      });
    }
  };

  const youtubeVideoId = getYouTubeVideoId(videoUrl);
  const [controlAllow, setControlAllow] = useState(false);

  return (
    <main className="min-h-screen bg-black text-white">
      <div className="mx-auto max-w-7xl px-8 py-10">

        {/* Header */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-5">

          <div>
            <h1 className="text-4xl font-extrabold tracking-tight">
              Watch Room
            </h1>

            <p className="mt-2 text-slate-400">
              Enjoy synchronized playback with your friends.
            </p>
          </div>

          <div className="flex gap-3">

            <span className="rounded-full border border-red-600 bg-red-950/40 px-5 py-2 text-sm font-semibold text-red-400">
              Room : {roomId}
            </span>

            <span
              className={`rounded-full px-5 py-2 text-sm font-semibold ${isAdmin
                ? "bg-red-600 text-white"
                : controlAllow ? "bg-green-600 text-white"
                  : "bg-slate-800 text-slate-300"
                }`}
            >
              {isAdmin ? "Admin" : "Member"}
            </span>
            {isAdmin && (
              <>
                <button
                  onClick={() => {
                    socket.emit("toggle-member-control", {
                      roomId,
                      allow: !controlAllow,
                    });
                  }}
                  className={`rounded-full px-5 py-2 text-sm font-semibold transition-all duration-300 ${controlAllow
                    ? "bg-green-600 hover:bg-green-500"
                    : "bg-yellow-600 hover:bg-yellow-500"
                    }`}
                >
                  {controlAllow
                    ? "✅ Member Controls ON"
                    : "🚫 Member Controls OFF"}
                </button>
                <button
                  onClick={handleLeaveRoom}
                  className="rounded-full bg-red-600 px-5 py-2 text-sm font-semibold text-white transition-all duration-300 hover:bg-red-500"
                >
                  Leave Room
                </button>
              </>
            )}

          </div>
        </div>

        {/* Main Card */}

        <div className="overflow-hidden rounded-3xl border border-slate-800 bg-[#0d0d10] shadow-2xl">

          {/* Top Bar */}

          <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">

            <div className="flex items-center gap-3">

              <span className="h-3 w-3 rounded-full bg-red-500"></span>
              <span className="h-3 w-3 rounded-full bg-yellow-500"></span>
              <span className="h-3 w-3 rounded-full bg-green-500"></span>

              <span className="ml-4 text-slate-300">
                SyncWatch Room
              </span>

            </div>

            <div className="rounded-full bg-slate-900 px-4 py-1 text-sm text-slate-400">
              👥 {memberCount}/4 Members
            </div>

          </div>

          {/* Video */}

          <div className="bg-black">

            {!videoUrl ? (
              <div className="flex aspect-video items-center justify-center text-slate-400">
                Loading video...
              </div>
            ) : videoType === "youtube" ? (
              youtubeVideoId ? (
                <YouTube
                  videoId={youtubeVideoId}
                  onReady={handleYouTubeReady}
                  onStateChange={handleYouTubeStateChange}
                  opts={{
                    width: "100%",
                    height: "700",
                    playerVars: {
                      autoplay: 0,
                      controls: isAdmin ? 1 : controlAllow ? 1 : 0,
                      rel: 0,
                    },
                  }}
                  className="aspect-video w-full"
                />
              ) : (
                <div className="flex aspect-video items-center justify-center text-red-500">
                  Invalid YouTube Link
                </div>
              )
            ) : (
              <video
                ref={playerRef}
                src={videoUrl}
                controls={isAdmin || controlAllow}
                muted
                preload="auto"
                onLoadedMetadata={handleCloudinaryLoadedMetadata}
                onPlay={handleAdminPlay}
                onPause={handleAdminPause}
                onSeeked={handleAdminSeek}
                className="aspect-video w-full bg-black"
              />
            )}

          </div>

          {/* Footer */}

          <div className="flex flex-wrap items-center justify-between border-t border-slate-800 px-6 py-4">

            <div className="flex gap-4 text-sm text-slate-400">

              <span>🎬 SyncWatch</span>

              <span>
                {videoType === "youtube"
                  ? "YouTube"
                  : "Cloudinary Video"}
              </span>

            </div>

            <div className="rounded-full bg-red-600 px-4 py-1 text-sm font-semibold">
              LIVE
            </div>

          </div>

        </div>

        {!isAdmin && (
          <div className="mt-6 rounded-xl border border-yellow-700 bg-yellow-900/20 p-4 text-yellow-300">
            Browser autoplay restrictions may prevent the video from starting
            automatically. Click once anywhere on the video if it doesn't begin.
          </div>
        )}

      </div>
    </main>
  );
}

export default WatchRoom;