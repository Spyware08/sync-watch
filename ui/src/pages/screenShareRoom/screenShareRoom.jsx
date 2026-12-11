import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Film,
  Loader2,
  LogOut,
  Maximize,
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
import { useVoiceChat } from "../../hooks/useVoiceChat";
import { useScreenShare } from "../../hooks/useScreenShare";
import {
  cancelScheduledLeaveRoom,
  scheduleLeaveRoom,
} from "../../utils/roomLeave";

function ScreenShareRoom() {
  const { roomId } = useParams();
  const navigate = useNavigate();

  const videoContainerRef = useRef(null);
  const screenVideoRef = useRef(null);
  const localFileVideoRef = useRef(null);
  const localFileInputRef = useRef(null);
  const capturedVideoUrlRef = useRef("");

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
  const [localVideoUrl, setLocalVideoUrl] = useState("");
  const [localVideoName, setLocalVideoName] = useState("");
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
    setScreenError,
    syncInitialShareState,
    startScreenShare,
    startCustomStreamShare,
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
      socket.off("room-error", handleRoomError);
      socket.off("room-closed", handleRoomClosed);
      socket.off("member-control-updated", handleMemberControlUpdated);
    };
  }, [roomId, navigate, syncInitialShareState]);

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

  const handleFullscreen = () => {
    const container = videoContainerRef.current;
    if (!container) return;

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (container.requestFullscreen) {
      container.requestFullscreen().catch(() => {});
    }
  };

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

  const cleanupLocalVideoFile = () => {
    if (localFileVideoRef.current) {
      localFileVideoRef.current.pause();
    }
    if (localVideoUrl) {
      URL.revokeObjectURL(localVideoUrl);
    }
    capturedVideoUrlRef.current = "";
    setLocalVideoUrl("");
    setLocalVideoName("");
  };

  useEffect(() => {
    return () => {
      if (localVideoUrl) {
        URL.revokeObjectURL(localVideoUrl);
      }
    };
  }, [localVideoUrl]);

  useEffect(() => {
    if (
      !localVideoUrl ||
      isSharingLocal ||
      capturedVideoUrlRef.current !== localVideoUrl
    ) {
      return;
    }

    const timer = setTimeout(() => {
      if (localFileVideoRef.current) {
        localFileVideoRef.current.pause();
      }
      capturedVideoUrlRef.current = "";
      setLocalVideoUrl("");
      setLocalVideoName("");
    }, 0);

    return () => clearTimeout(timer);
  }, [localVideoUrl, isSharingLocal]);

  const handleStopAllSharing = () => {
    stopScreenShare();
    cleanupLocalVideoFile();
  };

  const handleStartScreenShare = async () => {
    cleanupLocalVideoFile();
    await startScreenShare();
  };

  const handleLocalVideoSelected = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (isSharingLocal) {
      stopScreenShare();
    }
    cleanupLocalVideoFile();

    const objectUrl = URL.createObjectURL(file);
    setScreenError("");
    setLocalVideoUrl(objectUrl);
    setLocalVideoName(file.name);
  };

  const handleLocalVideoPlaying = () => {
    const videoEl = localFileVideoRef.current;
    if (!videoEl || !localVideoUrl || capturedVideoUrlRef.current === localVideoUrl) {
      return;
    }

    const captureFn = videoEl.captureStream || videoEl.mozCaptureStream;
    if (typeof captureFn !== "function") {
      setScreenError("This browser does not support streaming local video files.");
      cleanupLocalVideoFile();
      return;
    }

    const stream = captureFn.call(videoEl);
    if (!stream || stream.getVideoTracks().length === 0) return;

    capturedVideoUrlRef.current = localVideoUrl;
    startCustomStreamShare(stream);
  };

  const canShareScreen = isAdmin || controlAllow;
  const canShareLocalVideo =
    typeof HTMLMediaElement !== "undefined" &&
    (typeof HTMLMediaElement.prototype.captureStream === "function" ||
      typeof HTMLMediaElement.prototype.mozCaptureStream === "function");
  const someoneElseSharing =
    isScreenSharing && Boolean(screenSharerId) && !isSharingLocal;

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
              className="relative mt-4 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:mt-6 sm:rounded-3xl"
            >
              {localVideoUrl ? (
                <>
                  <video
                    key={localVideoUrl}
                    ref={localFileVideoRef}
                    src={localVideoUrl}
                    controls
                    autoPlay
                    playsInline
                    onPlaying={handleLocalVideoPlaying}
                    onError={() => {
                      setScreenError(
                        "Could not play this video format in the browser. Try MP4 or WebM."
                      );
                      handleStopAllSharing();
                    }}
                    className="aspect-video w-full bg-black object-contain"
                  />

                  <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2 sm:left-4 sm:top-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-3 py-1 text-xs font-semibold text-white shadow">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                      Streaming: {localVideoName || "Local Video"}
                    </span>
                  </div>
                </>
              ) : activeStream ? (
                <>
                  <video
                    ref={screenVideoRef}
                    autoPlay
                    playsInline
                    muted={isSharingLocal || isStreamMuted}
                    className="aspect-video w-full bg-black object-contain"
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

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    {canShareScreen && canBroadcastScreen && (
                      <button
                        type="button"
                        onClick={handleStartScreenShare}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-500 sm:text-base"
                      >
                        <MonitorUp size={18} />
                        Share Your Screen
                      </button>
                    )}

                    {canShareScreen && canShareLocalVideo && (
                      <button
                        type="button"
                        onClick={() => localFileInputRef.current?.click()}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition hover:border-red-500 hover:bg-zinc-800 sm:text-base"
                      >
                        <Film size={18} className="text-red-400" />
                        Share Local Video
                      </button>
                    )}
                  </div>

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
                <input
                  ref={localFileInputRef}
                  type="file"
                  accept="video/*"
                  onChange={handleLocalVideoSelected}
                  className="hidden"
                />

                {isSharingLocal || localVideoUrl ? (
                  <button
                    type="button"
                    onClick={handleStopAllSharing}
                    className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-500 bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-500"
                  >
                    <MonitorOff size={16} />
                    Stop Sharing
                  </button>
                ) : (
                  canShareScreen &&
                  (!isScreenSharing || isAdmin) && (
                    <>
                      {canBroadcastScreen && (
                        <button
                          type="button"
                          onClick={handleStartScreenShare}
                          className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-500"
                        >
                          <MonitorUp size={16} />
                          {isScreenSharing ? "Take Over Share" : "Share Screen"}
                        </button>
                      )}

                      {canShareLocalVideo && (
                        <button
                          type="button"
                          onClick={() => localFileInputRef.current?.click()}
                          className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-sm font-semibold text-white transition hover:border-red-500 hover:bg-zinc-800"
                        >
                          <Film size={16} className="text-red-400" />
                          Share Local Video
                        </button>
                      )}
                    </>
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
