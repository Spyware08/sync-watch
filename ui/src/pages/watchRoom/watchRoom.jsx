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
  Mic,
  MicOff,
  ShieldCheck,
  ShieldOff,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import socket from "../../api/socket";
import { useVoiceChat } from "../../hooks/useVoiceChat";
import { getYouTubeVideoId } from "../../utils/youtube";

function RemoteAudio({
  stream,
  muted,
  unlockVersion,
  onPlaybackBlocked,
  onPlaybackSucceeded,
}) {
  const audioRef = useRef(null);

  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    audioEl.muted = Boolean(muted);
  }, [muted]);

  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl || !stream) return;

    audioEl.srcObject = stream;
    audioEl.muted = Boolean(muted);
    audioEl
      .play()
      .then(() => {
        onPlaybackSucceeded();
      })
      .catch(() => {
        onPlaybackBlocked();
      });

    return () => {
      audioEl.pause();
      audioEl.srcObject = null;
    };
  }, [stream, muted, unlockVersion, onPlaybackBlocked, onPlaybackSucceeded]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
}

function WatchRoom() {
  const { roomId } = useParams();
  const navigate = useNavigate();

  // For Cloudinary: HTML video element
  // For YouTube: YouTube player instance
  const playerRef = useRef(null);
  const videoContainerRef = useRef(null);

  const [videoUrl, setVideoUrl] = useState("");
  const [videoType, setVideoType] = useState("cloudinary");
  const [isAdmin, setIsAdmin] = useState(false);
  const [controlAllow, setControlAllow] = useState(false);
  const [memberCount, setMemberCount] = useState(1);
  const [roomError, setRoomError] = useState("");
  const [copied, setCopied] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isRoomJoined, setIsRoomJoined] = useState(false);
  const [selfSocketId, setSelfSocketId] = useState("");
  const [audioUnlockVersion, setAudioUnlockVersion] = useState(0);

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
    syncTimeoutRef.current = setTimeout(() => {
      isSyncingRef.current = false;
    }, 500);
  }, []);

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
      const nextVideoType = room.videoType || "cloudinary";
      videoTypeRef.current = nextVideoType;
      roomVideoStateRef.current = {
        currentTime: room.currentTime || 0,
        isPlaying: room.isPlaying || false,
      };

      setRoomError("");
      setIsRoomJoined(true);
      setSelfSocketId(room.selfSocketId || socket.id || "");
      setVideoUrl(room.videoUrl || "");
      setVideoType(nextVideoType);
      setIsAdmin(Boolean(room.isAdmin));
      setControlAllow(Boolean(room.memberControl));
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
      roomVideoStateRef.current = {
        ...roomVideoStateRef.current,
        currentTime,
      };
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
      setIsRoomJoined(false);
      setRoomError(message || "Could not join room.");
    };

    const handleRoomClosed = ({ message }) => {
      closedByServer = true;
      setIsRoomJoined(false);
      setRoomError(message || "Room was closed by the host.");
    };

    const handleMemberControlUpdated = ({ allow }) => {
      roomVideoStateRef.current = {
        ...roomVideoStateRef.current,
        currentTime: getCurrentTime(),
      };
      setControlAllow(Boolean(allow));
    };

    socket.on("room-state", handleRoomState);
    socket.on("sync-play", handleSyncPlay);
    socket.on("sync-pause", handleSyncPause);
    socket.on("sync-seek", handleSyncSeek);
    socket.on("sync-time-update", handleSyncTimeUpdate);
    socket.on("member-count", handleMemberCount);
    socket.on("room-error", handleRoomError);
    socket.on("room-closed", handleRoomClosed);
    socket.on("member-control-updated", handleMemberControlUpdated);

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
    if ((!isAdmin && !controlAllow) || isSyncingRef.current) return;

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

  const handleToggleMemberControl = () => {
    if (!isAdmin) return;

    socket.emit("toggle-member-control", {
      roomId,
      allow: !controlAllow,
    });
  };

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
  const canControlPlayback = isAdmin || controlAllow;

  const {
    isVoiceConnected,
    isConnectingVoice,
    isMicMuted,
    isVoiceAudioMuted,
    hasMicStream,
    voicePeers,
    remoteStreams,
    speakingIds,
    voiceNotice,
    audioPlaybackBlocked,
    setAudioPlaybackBlocked,
    toggleMicMute,
    toggleVoiceAudio,
  } = useVoiceChat({
    roomId,
    socket,
    isRoomReady: isRoomJoined && !roomError,
    selfSocketId,
  });

  const handlePlaybackBlocked = useCallback(() => {
    setAudioPlaybackBlocked(true);
  }, [setAudioPlaybackBlocked]);

  const handlePlaybackSucceeded = useCallback(() => {
    setAudioPlaybackBlocked(false);
  }, [setAudioPlaybackBlocked]);

  const handleToggleMic = async () => {
    setAudioUnlockVersion((prev) => prev + 1);
    await toggleMicMute();
  };

  const handleToggleVoiceAudio = () => {
    setAudioUnlockVersion((prev) => prev + 1);
    toggleVoiceAudio();
  };

  const voiceParticipantCount = isVoiceConnected ? 1 + voicePeers.length : 0;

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

                {isAdmin && (
                  <button
                    type="button"
                    onClick={handleToggleMemberControl}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition sm:px-3.5 sm:py-1.5 sm:text-sm ${
                      controlAllow
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                        : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-amber-500/50 hover:text-amber-300"
                    }`}
                  >
                    {controlAllow ? (
                      <>
                        <ShieldCheck size={14} />
                        Member Controls: ON
                      </>
                    ) : (
                      <>
                        <ShieldOff size={14} />
                        Member Controls: OFF
                      </>
                    )}
                  </button>
                )}

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold sm:px-3.5 sm:py-1.5 sm:text-sm ${
                    isAdmin
                      ? "bg-red-600 text-white"
                      : controlAllow
                        ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border border-zinc-700 bg-zinc-900 text-zinc-300"
                  }`}
                >
                  {isAdmin && <Crown size={13} className="sm:h-[14px] sm:w-[14px]" />}
                  {isAdmin ? "Host" : controlAllow ? "Member (Controls)" : "Member"}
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
                    key={`${youtubeVideoId}-${canControlPlayback ? "ctrl" : "view"}`}
                    videoId={youtubeVideoId}
                    onReady={handleYouTubeReady}
                    onStateChange={handleYouTubeStateChange}
                    opts={{
                      width: "100%",
                      height: "100%",
                      playerVars: {
                        autoplay: 0,
                        controls: canControlPlayback ? 1 : 0,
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
                  controls={canControlPlayback}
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
                ) : controlAllow ? (
                  <span>
                    Host enabled member controls — play, pause, and seek actions
                    sync to everyone.
                    {autoplayBlocked
                      ? " Browser muted autoplay — click Unmute to hear audio."
                      : ""}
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

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleMic}
                  disabled={isConnectingVoice}
                  aria-label={isMicMuted ? "Turn microphone on" : "Turn microphone off"}
                  title={isMicMuted ? "Turn mic on" : "Turn mic off"}
                  className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    !isVoiceConnected || isMicMuted
                      ? "border-red-500 bg-red-600/20 text-red-300 hover:bg-red-600/30"
                      : "border-emerald-500/60 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                  }`}
                >
                  {isConnectingVoice ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : isMicMuted ? (
                    <MicOff size={18} />
                  ) : (
                    <Mic size={18} />
                  )}
                </button>

                {videoUrl && videoType === "cloudinary" && (
                  <>
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={isMuted ? "Unmute video audio" : "Mute video audio"}
                      title={isMuted ? "Unmute video" : "Mute video"}
                      className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border transition ${
                        autoplayBlocked || isMuted
                          ? "border-red-500 bg-red-600/20 text-red-300 hover:bg-red-600/30"
                          : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-red-500"
                      }`}
                    >
                      {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                    </button>

                    {!canControlPlayback && (
                      <button
                        type="button"
                        onClick={handleFullscreen}
                        className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-200 transition hover:border-red-500"
                      >
                        <Maximize size={16} />
                        Fullscreen
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Voice Chat Bar */}
            <div className="mt-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                      isVoiceConnected
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-zinc-700 bg-zinc-900 text-zinc-400"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isVoiceConnected ? "bg-emerald-400" : "bg-zinc-500"
                      }`}
                    />
                    {isVoiceConnected
                      ? `Voice Chat (${voiceParticipantCount} Active)`
                      : "Connecting Voice..."}
                  </span>

                  {isVoiceConnected && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                          speakingIds.self
                            ? "border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                            : "border-zinc-800 bg-zinc-900 text-zinc-300"
                        }`}
                      >
                        {isMicMuted ? (
                          <MicOff size={12} className="text-red-400" />
                        ) : (
                          <Mic size={12} className="text-emerald-400" />
                        )}
                        You{isAdmin ? " (Host)" : ""}
                        {!hasMicStream && " • Listen"}
                      </span>

                      {voicePeers.map((peer, index) => {
                        const isSpeaking = Boolean(speakingIds[peer.socketId]);
                        return (
                          <span
                            key={peer.socketId}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                              isSpeaking
                                ? "border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                                : "border-zinc-800 bg-zinc-900 text-zinc-300"
                            }`}
                          >
                            {peer.isMuted ? (
                              <MicOff size={12} className="text-red-400" />
                            ) : (
                              <Mic size={12} className="text-emerald-400" />
                            )}
                            {peer.isAdmin ? "Host" : `Member ${index + 1}`}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleToggleVoiceAudio}
                  aria-label={
                    audioPlaybackBlocked
                      ? "Enable voice audio"
                      : isVoiceAudioMuted
                        ? "Unmute voice audio"
                        : "Mute voice audio"
                  }
                  title={
                    audioPlaybackBlocked
                      ? "Enable voice audio"
                      : isVoiceAudioMuted
                        ? "Unmute voice audio"
                        : "Mute voice audio"
                  }
                  className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition ${
                    audioPlaybackBlocked || isVoiceAudioMuted
                      ? "border-red-500 bg-red-600/20 text-red-300 hover:bg-red-600/30"
                      : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-red-500"
                  }`}
                >
                  {audioPlaybackBlocked || isVoiceAudioMuted ? (
                    <VolumeX size={18} />
                  ) : (
                    <Volume2 size={18} />
                  )}
                </button>
              </div>

              {Object.entries(remoteStreams).map(([peerId, stream]) => (
                <RemoteAudio
                  key={peerId}
                  stream={stream}
                  muted={isVoiceAudioMuted}
                  unlockVersion={audioUnlockVersion}
                  onPlaybackBlocked={handlePlaybackBlocked}
                  onPlaybackSucceeded={handlePlaybackSucceeded}
                />
              ))}

              {voiceNotice && (
                <p className="mt-2.5 text-xs text-amber-400">{voiceNotice}</p>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}

export default WatchRoom;
