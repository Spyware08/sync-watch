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
import VoiceChatBar from "../../components/VoiceChatBar";
import JoinRequestsBanner from "../../components/JoinRequestsBanner";
import WaitingApprovalCard from "../../components/WaitingApprovalCard";
import socket from "../../api/socket";
import { useToast } from "../../context/toastState";
import { useVoiceChat } from "../../hooks/useVoiceChat";
import { getYouTubeVideoId } from "../../utils/youtube";
import {
  cancelScheduledLeaveRoom,
  scheduleLeaveRoom,
} from "../../utils/roomLeave";

function WatchRoom() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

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
  const [isWaitingApproval, setIsWaitingApproval] = useState(false);
  const [joinRequests, setJoinRequests] = useState([]);
  const [selfSocketId, setSelfSocketId] = useState("");
  const [audioUnlockVersion, setAudioUnlockVersion] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoAspect, setVideoAspect] = useState(16 / 9);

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
    cancelScheduledLeaveRoom(roomId);

    let guestName;
    try {
      guestName = sessionStorage.getItem("syncwatch_guest_name") || "Guest";
    } catch {
      guestName = "Guest";
    }

    socket.emit("join-room", { roomId, name: guestName });

    const handleRoomState = (room) => {
      if (room.roomType === "screenshare" || room.videoType === "screenshare") {
        closedByServer = true;
        navigate(`/screen-share/${roomId}`, { replace: true });
        return;
      }

      const nextVideoType = room.videoType || "cloudinary";
      videoTypeRef.current = nextVideoType;
      roomVideoStateRef.current = {
        currentTime: room.currentTime || 0,
        isPlaying: room.isPlaying || false,
      };

      setRoomError("");
      setIsWaitingApproval(false);
      setIsRoomJoined(true);
      setSelfSocketId(room.selfSocketId || socket.id || "");
      setVideoUrl(room.videoUrl || "");
      setVideoType(nextVideoType);
      setIsAdmin(Boolean(room.isAdmin));
      setControlAllow(Boolean(room.memberControl));
      setMemberCount(room.memberCount || 1);
      setJoinRequests(Array.isArray(room.pendingRequests) ? room.pendingRequests : []);
    };

    const handleJoinRequestPending = () => {
      setRoomError("");
      setIsRoomJoined(false);
      setIsWaitingApproval(true);
    };

    const handleJoinRequestDenied = ({ message }) => {
      closedByServer = true;
      setIsWaitingApproval(false);
      setIsRoomJoined(false);
      setRoomError(message || "The host declined your request to join.");
    };

    const handleJoinRequestsUpdated = ({ requests }) => {
      setJoinRequests(Array.isArray(requests) ? requests : []);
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

    const handleMemberJoined = ({ name, memberCount: nextCount }) => {
      toast.join(
        `${name || "A user"} joined the room`,
        nextCount ? `${nextCount} viewers in room` : ""
      );
    };

    const handleRoomError = ({ message }) => {
      closedByServer = true;
      setIsWaitingApproval(false);
      setIsRoomJoined(false);
      setRoomError(message || "Could not join room.");
    };

    const handleRoomClosed = ({ message }) => {
      closedByServer = true;
      setIsWaitingApproval(false);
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
    socket.on("join-request-pending", handleJoinRequestPending);
    socket.on("join-request-denied", handleJoinRequestDenied);
    socket.on("join-requests-updated", handleJoinRequestsUpdated);
    socket.on("sync-play", handleSyncPlay);
    socket.on("sync-pause", handleSyncPause);
    socket.on("sync-seek", handleSyncSeek);
    socket.on("sync-time-update", handleSyncTimeUpdate);
    socket.on("member-count", handleMemberCount);
    socket.on("member-joined", handleMemberJoined);
    socket.on("room-error", handleRoomError);
    socket.on("room-closed", handleRoomClosed);
    socket.on("member-control-updated", handleMemberControlUpdated);

    return () => {
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }
      if (!closedByServer) {
        scheduleLeaveRoom(socket, roomId);
      }
      socket.off("room-state", handleRoomState);
      socket.off("join-request-pending", handleJoinRequestPending);
      socket.off("join-request-denied", handleJoinRequestDenied);
      socket.off("join-requests-updated", handleJoinRequestsUpdated);
      socket.off("sync-play", handleSyncPlay);
      socket.off("sync-pause", handleSyncPause);
      socket.off("sync-seek", handleSyncSeek);
      socket.off("sync-time-update", handleSyncTimeUpdate);
      socket.off("member-count", handleMemberCount);
      socket.off("member-joined", handleMemberJoined);
      socket.off("room-error", handleRoomError);
      socket.off("room-closed", handleRoomClosed);
      socket.off("member-control-updated", handleMemberControlUpdated);
    };
  }, [
    roomId,
    navigate,
    toast,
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

  const handleCloudinaryLoadedMetadata = async (event) => {
    const { videoWidth, videoHeight } = event.currentTarget;
    if (videoWidth > 0 && videoHeight > 0) {
      setVideoAspect(videoWidth / videoHeight);
    }

    const { currentTime, isPlaying } = roomVideoStateRef.current;
    setCurrentTime(currentTime);

    if (isPlaying) {
      await playVideo();
    }
  };

  const handleCloudinaryResize = (event) => {
    const { videoWidth, videoHeight } = event.currentTarget;
    if (videoWidth > 0 && videoHeight > 0) {
      setVideoAspect(videoWidth / videoHeight);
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

  const handleRespondJoinRequest = (targetSocketId, allow) => {
    if (!isAdmin) return;

    socket.emit("respond-join-request", {
      roomId,
      targetSocketId,
      allow,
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

    const activeFullscreenEl =
      document.fullscreenElement || document.webkitFullscreenElement;

    if (activeFullscreenEl) {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } else if (container.requestFullscreen) {
      container.requestFullscreen().catch(() => {});
    } else if (container.webkitRequestFullscreen) {
      container.webkitRequestFullscreen();
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      const activeFullscreenEl =
        document.fullscreenElement || document.webkitFullscreenElement;
      setIsFullscreen(
        Boolean(
          activeFullscreenEl &&
            activeFullscreenEl === videoContainerRef.current
        )
      );
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener(
        "webkitfullscreenchange",
        handleFullscreenChange
      );
    };
  }, []);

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

  const handleToggleMic = async () => {
    setAudioUnlockVersion((prev) => prev + 1);
    await toggleMicMute();
  };

  const handleToggleVoiceAudio = () => {
    setAudioUnlockVersion((prev) => prev + 1);
    toggleVoiceAudio();
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-black text-white">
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
        ) : isWaitingApproval ? (
          <WaitingApprovalCard
            roomId={roomId}
            onCancel={() => navigate("/join-room")}
          />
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

            {isAdmin && (
              <JoinRequestsBanner
                requests={joinRequests}
                onRespond={handleRespondJoinRequest}
              />
            )}

            {/* Video Player */}
            <div
              ref={videoContainerRef}
              style={
                !isFullscreen && videoUrl
                  ? {
                      width: `min(100%, calc(80dvh * ${
                        videoType === "youtube" ? 16 / 9 : videoAspect
                      }))`,
                      aspectRatio: String(
                        videoType === "youtube" ? 16 / 9 : videoAspect
                      ),
                    }
                  : undefined
              }
              className={
                isFullscreen
                  ? "flex h-full w-full items-center justify-center overflow-hidden bg-black"
                  : "mx-auto mt-4 w-full overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl sm:mt-6 sm:rounded-3xl"
              }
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
                    className="h-full w-full"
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
                  onResize={handleCloudinaryResize}
                  onVolumeChange={(event) => {
                    setIsMuted(event.currentTarget.muted);
                  }}
                  onPlay={handleAdminPlay}
                  onPause={handleAdminPause}
                  onSeeked={handleAdminSeek}
                  className="block h-full w-full bg-black object-contain"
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
            <VoiceChatBar
              isVoiceConnected={isVoiceConnected}
              isMicMuted={isMicMuted}
              isVoiceAudioMuted={isVoiceAudioMuted}
              hasMicStream={hasMicStream}
              isAdmin={isAdmin}
              voicePeers={voicePeers}
              remoteStreams={remoteStreams}
              speakingIds={speakingIds}
              voiceNotice={voiceNotice}
              audioPlaybackBlocked={audioPlaybackBlocked}
              audioUnlockVersion={audioUnlockVersion}
              setAudioPlaybackBlocked={setAudioPlaybackBlocked}
              onToggleVoiceAudio={handleToggleVoiceAudio}
            />
          </>
        )}
      </section>
    </main>
  );
}

export default WatchRoom;
