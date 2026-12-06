import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import YouTube from "react-youtube";
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Loader2,
  LogOut,
  Maximize,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import socket from "../../api/socket";
<<<<<<< HEAD
import { getYouTubeVideoId } from "../../utils/youtube";
=======
import { useNavigate } from "react-router-dom";
>>>>>>> f703ce6279be561f906719b0651cdc51997588a4

function WatchRoom() {
  const { roomId } = useParams();
  const navigate = useNavigate();

  // For Cloudinary: HTML video element
  // For YouTube: YouTube player instance
  const playerRef = useRef(null);
<<<<<<< HEAD
  const videoContainerRef = useRef(null);
=======
  const navigate = useNavigate();
>>>>>>> f703ce6279be561f906719b0651cdc51997588a4

  const [videoUrl, setVideoUrl] = useState("");
  const [videoType, setVideoType] = useState("cloudinary");
  const [isAdmin, setIsAdmin] = useState(false);
  const [memberCount, setMemberCount] = useState(1);
  const [roomError, setRoomError] = useState("");
  const [copied, setCopied] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const videoTypeRef = useRef("cloudinary");
  const roomVideoStateRef = useRef({
    currentTime: 0,
    isPlaying: false,
  });

  // Stops socket events from echoing events back to the server
  const isSyncingRef = useRef(false);
  const syncTimeoutRef = useRef(null);

  const markSyncing = useCallback(() => {
    isSyncingRef.current = true;
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
    }
<<<<<<< HEAD
    syncTimeoutRef.current = setTimeout(() => {
      isSyncingRef.current = false;
    }, 500);
  }, []);
=======
  };
  const handleLeaveRoom = () => {

    socket.disconnect();


    navigate("/");
  };
>>>>>>> f703ce6279be561f906719b0651cdc51997588a4

  const getCurrentTime = useCallback(() => {
    const player = playerRef.current;
    if (!player) return 0;

    if (videoTypeRef.current === "youtube") {
      return typeof player.getCurrentTime === "function"
        ? player.getCurrentTime()
        : 0;
    }

    return player.currentTime || 0;
  }, []);

  const setCurrentTime = useCallback((currentTime) => {
    const player = playerRef.current;
    if (!player) return;

    if (videoTypeRef.current === "youtube") {
      if (typeof player.seekTo === "function") {
        player.seekTo(currentTime, true);
      }
      return;
    }

    player.currentTime = currentTime;
  }, []);

  const playVideo = useCallback(async () => {
    const player = playerRef.current;
    if (!player) return;

    if (videoTypeRef.current === "youtube") {
      if (typeof player.playVideo === "function") {
        player.playVideo();
      }
      return;
    }

    try {
      await player.play();
      setAutoplayBlocked(false);
    } catch {
      // Browsers block unmuted autoplay before user interaction; retry muted
      try {
        player.muted = true;
        setIsMuted(true);
        await player.play();
        setAutoplayBlocked(true);
      } catch {
        setAutoplayBlocked(true);
      }
    }
  }, []);

  const pauseVideo = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;

    if (videoTypeRef.current === "youtube") {
      if (typeof player.pauseVideo === "function") {
        player.pauseVideo();
      }
      return;
    }

    player.pause();
  }, []);

  useEffect(() => {
    let closedByServer = false;

    socket.emit("join-room", { roomId });

    const handleRoomState = (room) => {
<<<<<<< HEAD
      const nextVideoType = room.videoType || "cloudinary";
      videoTypeRef.current = nextVideoType;
      roomVideoStateRef.current = {
=======
      setVideoUrl(room.videoUrl);
      setVideoType(room.videoType || "cloudinary");
      setIsAdmin(room.isAdmin);
      setMemberCount(room.memberCount || 1);
      setControlAllow(room.memberControl || false);

      setRoomVideoState({
>>>>>>> f703ce6279be561f906719b0651cdc51997588a4
        currentTime: room.currentTime || 0,
        isPlaying: room.isPlaying || false,
      };

      setRoomError("");
      setVideoUrl(room.videoUrl || "");
      setVideoType(nextVideoType);
      setIsAdmin(Boolean(room.isAdmin));
      setMemberCount(room.memberCount || 1);
    };

    const handleSyncPlay = async ({ currentTime }) => {
      roomVideoStateRef.current = { currentTime, isPlaying: true };
      markSyncing();

      setCurrentTime(currentTime);
      await playVideo();
    };

    const handleSyncPause = ({ currentTime }) => {
      roomVideoStateRef.current = { currentTime, isPlaying: false };
      markSyncing();

      setCurrentTime(currentTime);
      pauseVideo();
    };

    const handleSyncSeek = ({ currentTime }) => {
      roomVideoStateRef.current = {
        ...roomVideoStateRef.current,
        currentTime,
      };
      markSyncing();

      setCurrentTime(currentTime);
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

    const handleRoomError = ({ message }) => {
      closedByServer = true;
      setRoomError(message || "Could not join room.");
    };

    const handleRoomClosed = ({ message }) => {
<<<<<<< HEAD
      closedByServer = true;
      setRoomError(message || "Room was closed by the host.");
=======
      alert(message);

      navigate("/");
    };
    const handleMemberControlUpdated = ({ allow }) => {
      setControlAllow(allow);
>>>>>>> f703ce6279be561f906719b0651cdc51997588a4
    };

    socket.on("room-state", handleRoomState);
    socket.on("sync-play", handleSyncPlay);
    socket.on("sync-pause", handleSyncPause);
    socket.on("sync-seek", handleSyncSeek);
    socket.on("sync-time-update", handleSyncTimeUpdate);
    socket.on("member-count", handleMemberCount);
<<<<<<< HEAD
    socket.on("room-error", handleRoomError);
=======
    socket.on("member-control-updated", handleMemberControlUpdated);
>>>>>>> f703ce6279be561f906719b0651cdc51997588a4
    socket.on("room-closed", handleRoomClosed);

    return () => {
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }
      if (!closedByServer) {
        socket.emit("leave-room", { roomId });
      }
      socket.off("room-state", handleRoomState);
      socket.off("sync-play", handleSyncPlay);
      socket.off("sync-pause", handleSyncPause);
      socket.off("sync-seek", handleSyncSeek);
      socket.off("sync-time-update", handleSyncTimeUpdate);
      socket.off("member-count", handleMemberCount);
      socket.off("room-error", handleRoomError);
      socket.off("room-closed", handleRoomClosed);
      socket.off("member-control-updated", handleMemberControlUpdated);
    };
  }, [
    roomId,
    markSyncing,
    getCurrentTime,
    setCurrentTime,
    playVideo,
    pauseVideo,
  ]);

  useEffect(() => {
    if (!isAdmin) return;

    const timer = setInterval(() => {
      if (!playerRef.current) return;

      socket.emit("admin-time-update", {
        roomId,
        currentTime: getCurrentTime(),
      });
    }, 3000);

    return () => clearInterval(timer);
  }, [roomId, isAdmin, getCurrentTime]);

  const handleCloudinaryLoadedMetadata = async () => {
    const { currentTime, isPlaying } = roomVideoStateRef.current;
    setCurrentTime(currentTime);

    if (isPlaying) {
      await playVideo();
    }
  };

  const handleYouTubeReady = async (event) => {
    playerRef.current = event.target;
    const { currentTime, isPlaying } = roomVideoStateRef.current;

    setCurrentTime(currentTime);

    if (isPlaying) {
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

<<<<<<< HEAD
  const handleCopyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleToggleMute = () => {
    const player = playerRef.current;
    if (!player || videoType !== "cloudinary") return;

    const nextMuted = !player.muted;
    player.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted) {
      setAutoplayBlocked(false);
    }
  };

  const handleFullscreen = () => {
    const container = videoContainerRef.current;
    if (!container) return;

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (container.requestFullscreen) {
      container.requestFullscreen().catch(() => {});
    }
  };

  const youtubeVideoId =
    videoType === "youtube" ? getYouTubeVideoId(videoUrl) : "";

  return (
    <main className="min-h-screen bg-black text-white">
      <Navbar
        rightContent={
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 px-3 py-2 text-xs font-medium transition hover:border-red-500 hover:bg-zinc-900 sm:gap-2 sm:px-4 sm:text-sm"
          >
            <LogOut size={15} className="sm:h-4 sm:w-4" />
            Leave Room
          </button>
        }
      />

      <section className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {roomError ? (
          <div className="mx-auto mt-6 max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-center shadow-2xl sm:mt-10 sm:rounded-3xl sm:p-8">
            <div className="mx-auto mb-4 inline-flex rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-red-500">
              <AlertCircle size={32} />
            </div>

            <h1 className="text-2xl font-bold">Room Unavailable</h1>
            <p className="mt-2 text-sm text-zinc-400">{roomError}</p>

            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => navigate("/join-room")}
                className="cursor-pointer rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold transition hover:bg-red-500"
              >
                Join Another Room
              </button>
              <button
                type="button"
                onClick={() => navigate("/")}
                className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-3 text-sm font-semibold transition hover:border-red-500 hover:bg-zinc-800"
              >
                Back to Home
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Room Header */}
            <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:px-5 sm:py-4">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 sm:justify-start sm:gap-3">
                <h1 className="min-w-0 break-all text-lg font-bold sm:text-2xl">
                  Room: <span className="text-red-500">{roomId}</span>
                </h1>

                <button
                  type="button"
                  onClick={handleCopyRoomCode}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-red-500 hover:text-white"
                >
                  {copied ? (
                    <>
                      <Check size={14} className="text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      Copy Code
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs text-zinc-300 sm:px-3.5 sm:py-1.5 sm:text-sm">
                  <Users size={14} className="text-red-500 sm:h-[15px] sm:w-[15px]" />
                  {memberCount}/4 Watching
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold sm:px-3.5 sm:py-1.5 sm:text-sm ${
                    isAdmin
                      ? "bg-red-600 text-white"
                      : "border border-zinc-700 bg-zinc-900 text-zinc-300"
                  }`}
                >
                  {isAdmin && <Crown size={13} className="sm:h-[14px] sm:w-[14px]" />}
                  {isAdmin ? "Host" : "Member"}
                </span>
              </div>
            </div>

            {/* Video Player */}
            <div
              ref={videoContainerRef}
              className="mt-4 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:mt-6 sm:rounded-3xl"
            >
              {!videoUrl ? (
                <div className="flex aspect-video flex-col items-center justify-center gap-3 text-zinc-400">
                  <Loader2 size={28} className="animate-spin text-red-500" />
                  <p className="text-sm">Loading room video...</p>
                </div>
              ) : videoType === "youtube" ? (
                youtubeVideoId ? (
                  <YouTube
                    videoId={youtubeVideoId}
                    onReady={handleYouTubeReady}
                    onStateChange={handleYouTubeStateChange}
                    opts={{
                      width: "100%",
                      height: "100%",
                      playerVars: {
                        autoplay: 0,
                        controls: isAdmin ? 1 : 0,
                        playsinline: 1,
                        rel: 0,
                      },
                    }}
                    className="aspect-video w-full"
                    iframeClassName="h-full w-full"
                  />
                ) : (
                  <div className="flex aspect-video items-center justify-center text-red-400">
                    Invalid YouTube link
                  </div>
                )
              ) : (
                <video
                  ref={playerRef}
                  src={videoUrl}
                  controls={isAdmin}
                  muted={isMuted}
                  playsInline
                  preload="auto"
                  onLoadedMetadata={handleCloudinaryLoadedMetadata}
                  onVolumeChange={(event) => {
                    setIsMuted(event.currentTarget.muted);
                  }}
                  onPlay={handleAdminPlay}
                  onPause={handleAdminPause}
                  onSeeked={handleAdminSeek}
                  className="aspect-video w-full bg-black"
                />
              )}
            </div>

            {/* Viewer Controls & Notices */}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs leading-5 text-zinc-400 sm:text-sm">
                {isAdmin ? (
                  <span>
                    You are the host. Play, pause, and seek actions sync to all
                    members.
                  </span>
                ) : (
                  <span>
                    Playback is controlled by the host.
                    {autoplayBlocked
                      ? " Browser muted autoplay — click Unmute to hear audio."
                      : ""}
                  </span>
                )}
              </div>

              {videoUrl && videoType === "cloudinary" && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition sm:flex-initial sm:py-2 ${
                      autoplayBlocked || isMuted
                        ? "border-red-500 bg-red-600/20 text-red-300 hover:bg-red-600/30"
                        : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-red-500"
                    }`}
                  >
                    {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                    {isMuted ? "Unmute" : "Mute"}
                  </button>

                  {!isAdmin && (
                    <button
                      type="button"
                      onClick={handleFullscreen}
                      className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-red-500 sm:flex-initial sm:py-2"
                    >
                      <Maximize size={16} />
                      Fullscreen
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </section>
=======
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
>>>>>>> f703ce6279be561f906719b0651cdc51997588a4
    </main>
  );
}

export default WatchRoom;
