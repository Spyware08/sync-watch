import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Loader2,
  LogOut,
  Maximize,
  Minimize,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  MonitorUp,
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
import { useScreenShare } from "../../hooks/useScreenShare";
import {
  cancelScheduledLeaveRoom,
  scheduleLeaveRoom,
} from "../../utils/roomLeave";

function ScreenShareRoom() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const videoContainerRef = useRef(null);
  const screenVideoRef = useRef(null);

  const [isAdmin, setIsAdmin] = useState(false);
  const [controlAllow, setControlAllow] = useState(false);
  const [memberCount, setMemberCount] = useState(1);
  const [roomError, setRoomError] = useState("");
  const [copied, setCopied] = useState(false);
  const [isRoomJoined, setIsRoomJoined] = useState(false);
  const [isWaitingApproval, setIsWaitingApproval] = useState(false);
  const [joinRequests, setJoinRequests] = useState([]);
  const [selfSocketId, setSelfSocketId] = useState("");
  const [audioUnlockVersion, setAudioUnlockVersion] = useState(0);
  const [isStreamMuted, setIsStreamMuted] = useState(false);
  const [streamAutoplayBlocked, setStreamAutoplayBlocked] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoAspect, setVideoAspect] = useState(16 / 9);
  const [videoFitMode, setVideoFitMode] = useState("contain");
  const isStreamMutedRef = useRef(false);

  const {
    localStream,
    remoteStream,
    isSharingLocal,
    isScreenSharing,
    screenSharerId,
    sharerIsAdmin,
    screenHasAudio,
    screenError,
    screenNotice,
    canBroadcastScreen,
    isSecureContext,
    syncInitialShareState,
    startScreenShare,
    stopScreenShare,
  } = useScreenShare({
    roomId,
    socket,
    isRoomReady: isRoomJoined && !roomError,
    selfSocketId,
  });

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
      if (room.roomType !== "screenshare" && room.videoType !== "screenshare") {
        closedByServer = true;
        navigate(`/watch-room/${roomId}`, { replace: true });
        return;
      }

      setRoomError("");
      setIsWaitingApproval(false);
      setIsRoomJoined(true);
      setSelfSocketId(room.selfSocketId || socket.id || "");
      setIsAdmin(Boolean(room.isAdmin));
      setControlAllow(Boolean(room.memberControl));
      setMemberCount(room.memberCount || 1);
      setJoinRequests(Array.isArray(room.pendingRequests) ? room.pendingRequests : []);

      syncInitialShareState({
        isScreenSharing: Boolean(room.isScreenSharing),
        screenSharerId: room.screenSharerId || null,
        screenHasAudio: Boolean(room.screenHasAudio),
      });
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
      setControlAllow(Boolean(allow));
    };

    socket.on("room-state", handleRoomState);
    socket.on("join-request-pending", handleJoinRequestPending);
    socket.on("join-request-denied", handleJoinRequestDenied);
    socket.on("join-requests-updated", handleJoinRequestsUpdated);
    socket.on("member-count", handleMemberCount);
    socket.on("member-joined", handleMemberJoined);
    socket.on("room-error", handleRoomError);
    socket.on("room-closed", handleRoomClosed);
    socket.on("member-control-updated", handleMemberControlUpdated);

    return () => {
      if (!closedByServer) {
        scheduleLeaveRoom(socket, roomId);
      }
      socket.off("room-state", handleRoomState);
      socket.off("join-request-pending", handleJoinRequestPending);
      socket.off("join-request-denied", handleJoinRequestDenied);
      socket.off("join-requests-updated", handleJoinRequestsUpdated);
      socket.off("member-count", handleMemberCount);
      socket.off("member-joined", handleMemberJoined);
      socket.off("room-error", handleRoomError);
      socket.off("room-closed", handleRoomClosed);
      socket.off("member-control-updated", handleMemberControlUpdated);
    };
  }, [roomId, navigate, toast, syncInitialShareState]);

  const activeStream = isSharingLocal ? localStream : remoteStream;

  // Bind active MediaStream (local preview or remote shared screen) to <video>
  useEffect(() => {
    const videoEl = screenVideoRef.current;
    if (!videoEl) return;

    if (!activeStream) {
      videoEl.srcObject = null;
      return;
    }

    videoEl.srcObject = activeStream;
    // Always mute local self-preview to avoid audio feedback
    videoEl.muted = isSharingLocal || isStreamMutedRef.current;

    videoEl
      .play()
      .then(() => {
        if (!isSharingLocal) {
          setStreamAutoplayBlocked(false);
        }
      })
      .catch(() => {
        if (isSharingLocal) return;
        videoEl.muted = true;
        isStreamMutedRef.current = true;
        setIsStreamMuted(true);
        setStreamAutoplayBlocked(true);
        videoEl.play().catch(() => {});
      });

    return () => {
      videoEl.pause();
      videoEl.srcObject = null;
    };
  }, [activeStream, isSharingLocal]);

  // Keep <video>.muted synced without tearing down srcObject on user unmute
  useEffect(() => {
    const videoEl = screenVideoRef.current;
    if (!videoEl) return;
    videoEl.muted = isSharingLocal || isStreamMuted;
  }, [isSharingLocal, isStreamMuted]);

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

  const handleToggleStreamMute = () => {
    if (isSharingLocal) return;
    const videoEl = screenVideoRef.current;
    const nextMuted = !isStreamMuted;
    isStreamMutedRef.current = nextMuted;
    if (videoEl) {
      videoEl.muted = nextMuted;
      if (!nextMuted) {
        videoEl.play().catch(() => {});
      }
    }
    setIsStreamMuted(nextMuted);
    if (!nextMuted) {
      setStreamAutoplayBlocked(false);
    }
  };

  const handleVideoGeometryChange = (event) => {
    const { videoWidth, videoHeight } = event.currentTarget;
    if (videoWidth > 0 && videoHeight > 0) {
      setVideoAspect(videoWidth / videoHeight);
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

  const canShareScreen = isAdmin || controlAllow;
  const someoneElseSharing =
    isScreenSharing && Boolean(screenSharerId) && !isSharingLocal;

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
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-400">
                    <Monitor size={13} />
                    Screen Share
                  </span>
                  <h1 className="min-w-0 break-all text-lg font-bold sm:text-2xl">
                    Room: <span className="text-red-500">{roomId}</span>
                  </h1>
                </div>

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
                  {memberCount}/4 In Room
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
                        Member Share: ON
                      </>
                    ) : (
                      <>
                        <ShieldOff size={14} />
                        Member Share: OFF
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
                  {isAdmin ? "Host" : controlAllow ? "Member (Can Share)" : "Viewer"}
                </span>
              </div>
            </div>

            {isAdmin && (
              <JoinRequestsBanner
                requests={joinRequests}
                onRespond={handleRespondJoinRequest}
              />
            )}

            {/* Screen Share Stage */}
            <div
              ref={videoContainerRef}
              style={
                !isFullscreen && activeStream
                  ? {
                      width: `min(100%, calc(80dvh * ${videoAspect}))`,
                      aspectRatio: String(videoAspect),
                    }
                  : undefined
              }
              className={
                isFullscreen
                  ? "relative flex h-full w-full items-center justify-center overflow-hidden bg-black"
                  : "relative mx-auto mt-4 w-full overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl sm:mt-6 sm:rounded-3xl"
              }
            >
              {activeStream ? (
                <>
                  <video
                    ref={screenVideoRef}
                    autoPlay
                    playsInline
                    muted={isSharingLocal || isStreamMuted}
                    onLoadedMetadata={handleVideoGeometryChange}
                    onResize={handleVideoGeometryChange}
                    className={
                      isFullscreen
                        ? `h-full w-full bg-black ${
                            videoFitMode === "cover"
                              ? "object-cover"
                              : "object-contain"
                          }`
                        : "block h-full w-full bg-black object-contain"
                    }
                  />

                  <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2 sm:left-4 sm:top-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-3 py-1 text-xs font-semibold text-white shadow">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                      {isSharingLocal
                        ? "You are sharing your screen"
                        : sharerIsAdmin
                          ? "Host is sharing LIVE"
                          : "Member is sharing LIVE"}
                    </span>

                    {screenHasAudio && !isSharingLocal && (
                      <span className="rounded-full border border-zinc-700 bg-black/70 px-2.5 py-1 text-xs text-zinc-200 backdrop-blur">
                        Audio Included
                      </span>
                    )}
                  </div>

                  {/* Floating Mic & Fullscreen Controls on the Video Player */}
                  <div className="absolute right-3 top-3 flex items-center gap-2 sm:right-4 sm:top-4">
                    <button
                      type="button"
                      onClick={handleToggleMic}
                      disabled={isConnectingVoice}
                      aria-label={
                        isMicMuted ? "Turn microphone on" : "Turn microphone off"
                      }
                      title={isMicMuted ? "Turn mic on" : "Turn mic off"}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        !isVoiceConnected || isMicMuted
                          ? "border-red-500/70 bg-black/75 text-red-300 hover:bg-red-600/30"
                          : "border-emerald-400/70 bg-emerald-600/85 text-white hover:bg-emerald-500"
                      }`}
                    >
                      {isConnectingVoice ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : isMicMuted ? (
                        <MicOff size={14} />
                      ) : (
                        <Mic size={14} />
                      )}
                      <span>{isMicMuted ? "Mic Off" : "Mic On"}</span>
                    </button>

                    {isFullscreen && (
                      <button
                        type="button"
                        onClick={() =>
                          setVideoFitMode((prev) =>
                            prev === "contain" ? "cover" : "contain"
                          )
                        }
                        className="cursor-pointer rounded-full border border-zinc-700 bg-black/75 px-3 py-1.5 text-xs font-semibold text-zinc-200 shadow-lg backdrop-blur transition hover:border-red-500"
                      >
                        {videoFitMode === "cover" ? "Fit" : "Fill"}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleFullscreen}
                      aria-label={
                        isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
                      }
                      title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-zinc-700 bg-black/75 text-zinc-200 shadow-lg backdrop-blur transition hover:border-red-500"
                    >
                      {isFullscreen ? (
                        <Minimize size={14} />
                      ) : (
                        <Maximize size={14} />
                      )}
                    </button>
                  </div>

                  {!isSharingLocal &&
                    screenHasAudio &&
                    (streamAutoplayBlocked || isStreamMuted) && (
                      <button
                        type="button"
                        onClick={handleToggleStreamMute}
                        className="absolute bottom-3 right-3 inline-flex cursor-pointer items-center gap-2 rounded-full border border-red-500 bg-red-600/95 px-4 py-2 text-xs font-semibold text-white shadow-lg transition hover:bg-red-500 sm:bottom-4 sm:right-4 sm:text-sm"
                      >
                        <VolumeX size={16} />
                        Tap to Unmute Audio
                      </button>
                    )}
                </>
              ) : someoneElseSharing ? (
                <div className="flex aspect-video flex-col items-center justify-center gap-3 px-4 text-center text-zinc-400">
                  <Loader2 size={30} className="animate-spin text-red-500" />
                  <p className="text-sm font-medium text-zinc-300">
                    Connecting to live screen share...
                  </p>
                </div>
              ) : !isRoomJoined ? (
                <div className="flex aspect-video flex-col items-center justify-center gap-3 text-zinc-400">
                  <Loader2 size={28} className="animate-spin text-red-500" />
                  <p className="text-sm">Joining screen share room...</p>
                </div>
              ) : (
                <div className="flex aspect-video flex-col items-center justify-center bg-gradient-to-br from-zinc-950 via-zinc-900/60 to-black px-6 text-center">
                  <div className="mb-4 inline-flex rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-red-500">
                    <MonitorUp size={34} />
                  </div>

                  <h2 className="text-xl font-bold text-white sm:text-2xl">
                    {!canBroadcastScreen
                      ? "Ready to Watch Screen Share"
                      : canShareScreen
                        ? "Ready to Share Your Screen"
                        : "Waiting for Screen Share"}
                  </h2>

                  <p className="mt-2 max-w-md text-xs leading-5 text-zinc-400 sm:text-sm">
                    {!isSecureContext
                      ? "Open this room over HTTPS to enable live audio and voice chat."
                      : !canBroadcastScreen
                        ? "Mobile browsers cannot broadcast their screen, but you can watch live screen shares and talk in voice chat once a desktop participant starts sharing."
                        : canShareScreen
                          ? "Share a browser tab, application window, or entire display in real time with system/tab audio."
                          : "The host has not started sharing yet. Once they share, their screen will appear here automatically."}
                  </p>

                  {canShareScreen && canBroadcastScreen && (
                    <button
                      type="button"
                      onClick={startScreenShare}
                      className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-500 sm:text-base"
                    >
                      <MonitorUp size={18} />
                      Share Your Screen
                    </button>
                  )}

                  {isAdmin && !canBroadcastScreen && !controlAllow && (
                    <button
                      type="button"
                      onClick={handleToggleMemberControl}
                      className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/15 px-5 py-2.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25 sm:text-sm"
                    >
                      <ShieldCheck size={16} />
                      Allow Desktop Members to Share
                    </button>
                  )}
                </div>
              )}
            </div>

            {screenError && (
              <div className="mt-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                {screenError}
              </div>
            )}

            {screenNotice && (
              <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
                {screenNotice}
              </div>
            )}

            {/* Screen & Voice Controls */}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs leading-5 text-zinc-400 sm:text-sm">
                {isSharingLocal ? (
                  <span>
                    Your screen is live to everyone in this room.
                  </span>
                ) : someoneElseSharing ? (
                  <span>
                    Watching live screen share.
                    {streamAutoplayBlocked
                      ? " Browser muted stream audio — click Unmute Stream to hear audio."
                      : ""}
                  </span>
                ) : !canBroadcastScreen ? (
                  <span>
                    Viewer mode on this device — mobile browsers can watch live
                    screen shares and join voice chat.
                  </span>
                ) : canShareScreen ? (
                  <span>
                    Click Share Screen to broadcast a tab, window, or display.
                  </span>
                ) : (
                  <span>
                    Only the host can share their screen unless Member Share is enabled.
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isSharingLocal ? (
                  <button
                    type="button"
                    onClick={stopScreenShare}
                    className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-500 bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-500"
                  >
                    <MonitorOff size={16} />
                    Stop Sharing
                  </button>
                ) : (
                  canShareScreen &&
                  canBroadcastScreen &&
                  (!isScreenSharing || isAdmin) && (
                    <button
                      type="button"
                      onClick={startScreenShare}
                      className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-500"
                    >
                      <MonitorUp size={16} />
                      {isScreenSharing ? "Take Over Share" : "Share Screen"}
                    </button>
                  )
                )}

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

                {someoneElseSharing && remoteStream && (
                  <button
                    type="button"
                    onClick={handleToggleStreamMute}
                    aria-label={
                      isStreamMuted
                        ? "Unmute shared screen audio"
                        : "Mute shared screen audio"
                    }
                    title={
                      isStreamMuted
                        ? "Unmute shared screen audio"
                        : "Mute shared screen audio"
                    }
                    className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition ${
                      streamAutoplayBlocked || isStreamMuted
                        ? "border-red-500 bg-red-600/20 text-red-300 hover:bg-red-600/30"
                        : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-red-500"
                    }`}
                  >
                    {isStreamMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                    <span className={isStreamMuted ? "inline" : "hidden sm:inline"}>
                      {isStreamMuted ? "Unmute Stream" : "Stream Audio"}
                    </span>
                  </button>
                )}

                {activeStream && (
                  <button
                    type="button"
                    onClick={handleFullscreen}
                    className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 text-sm font-medium text-zinc-200 transition hover:border-red-500"
                  >
                    <Maximize size={16} />
                    <span className="hidden sm:inline">Fullscreen</span>
                  </button>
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

export default ScreenShareRoom;
