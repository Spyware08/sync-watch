import { useCallback, useEffect, useRef, useState } from "react";

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ],
};

const AUDIO_CONSTRAINTS = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

function getFriendlyMicError(error) {
  if (!error) return "Could not access microphone. Listening only.";
  if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
    return "Microphone permission denied — click Mic Off to allow and talk.";
  }
  if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
    return "No microphone detected — listening only.";
  }
  if (error.name === "NotReadableError" || error.name === "TrackStartError") {
    return "Microphone is busy in another app — listening only.";
  }
  return "Microphone unavailable — listening only.";
}

export function useVoiceChat({ roomId, socket, isRoomReady, selfSocketId }) {
  const [isVoiceConnected, setIsVoiceConnected] = useState(false);
  const [isConnectingVoice, setIsConnectingVoice] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(true);
  const [isVoiceAudioMuted, setIsVoiceAudioMuted] = useState(false);
  const [hasMicStream, setHasMicStream] = useState(false);
  const [voicePeers, setVoicePeers] = useState([]);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [speakingIds, setSpeakingIds] = useState({});
  const [voiceNotice, setVoiceNotice] = useState("");
  const [audioPlaybackBlocked, setAudioPlaybackBlocked] = useState(false);

  const peersRef = useRef(new Map());
  const localStreamRef = useRef(null);
  const isVoiceJoinedRef = useRef(false);
  const isConnectingVoiceRef = useRef(false);
  const isMicMutedRef = useRef(true);
  const selfSocketIdRef = useRef(selfSocketId || "");
  const audioContextRef = useRef(null);
  const analysersRef = useRef(new Map());
  const hasAutoJoinedRef = useRef(false);
  const isUnmountedRef = useRef(false);

  useEffect(() => {
    selfSocketIdRef.current = selfSocketId || socket.id || "";
  }, [selfSocketId, socket]);

  const ensureAudioContext = useCallback(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!audioContextRef.current || audioContextRef.current.state === "closed") {
      audioContextRef.current = new AudioCtx();
    }
    if (audioContextRef.current.state === "suspended") {
      audioContextRef.current.resume().catch(() => {});
    }
    return audioContextRef.current;
  }, []);

  const attachSpeakingAnalyser = useCallback(
    (id, stream) => {
      try {
        const ctx = ensureAudioContext();
        if (!ctx || !stream || stream.getAudioTracks().length === 0) return;

        const existing = analysersRef.current.get(id);
        if (existing) {
          existing.source.disconnect();
          analysersRef.current.delete(id);
        }

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        analysersRef.current.set(id, { source, analyser, dataArray });
      } catch {
        // Ignore audio context restrictions
      }
    },
    [ensureAudioContext]
  );

  const detachSpeakingAnalyser = useCallback((id) => {
    const existing = analysersRef.current.get(id);
    if (existing) {
      try {
        existing.source.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      analysersRef.current.delete(id);
    }
  }, []);

  const closePeerConnection = useCallback(
    (peerSocketId) => {
      const entry = peersRef.current.get(peerSocketId);
      if (!entry) return;

      detachSpeakingAnalyser(peerSocketId);

      try {
        entry.pc.onicecandidate = null;
        entry.pc.ontrack = null;
        entry.pc.onconnectionstatechange = null;
        entry.pc.close();
      } catch {
        // Ignore close errors
      }

      peersRef.current.delete(peerSocketId);

      setRemoteStreams((prev) => {
        if (!prev[peerSocketId]) return prev;
        const next = { ...prev };
        delete next[peerSocketId];
        return next;
      });
    },
    [detachSpeakingAnalyser]
  );

  const cleanupAllVoiceResources = useCallback(() => {
    Array.from(peersRef.current.keys()).forEach((peerId) => {
      closePeerConnection(peerId);
    });

    detachSpeakingAnalyser("self");

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    analysersRef.current.clear();
    isVoiceJoinedRef.current = false;
    isConnectingVoiceRef.current = false;
    isMicMutedRef.current = true;
  }, [closePeerConnection, detachSpeakingAnalyser]);

  const acquireMicStream = useCallback(async () => {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      return {
        stream: null,
        errorMessage: "Microphone requires HTTPS or localhost — listening only.",
      };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: AUDIO_CONSTRAINTS,
        video: false,
      });
      return { stream, errorMessage: "" };
    } catch (error) {
      return {
        stream: null,
        errorMessage: getFriendlyMicError(error),
      };
    }
  }, []);

  const createPeerEntry = useCallback(
    (peerSocketId) => {
      const existing = peersRef.current.get(peerSocketId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(ICE_SERVERS);
      const myId = selfSocketIdRef.current || socket.id || "";
      const isInitiator = myId > peerSocketId;

      const entry = {
        pc,
        isInitiator,
        audioSender: null,
        pendingCandidates: [],
        offerSent: false,
      };

      peersRef.current.set(peerSocketId, entry);

      pc.onicecandidate = ({ candidate }) => {
        if (!candidate) return;
        socket.emit("voice-signal", {
          roomId,
          to: peerSocketId,
          candidate,
        });
      };

      pc.ontrack = (event) => {
        const streamToPlay =
          event.streams && event.streams[0]
            ? event.streams[0]
            : new MediaStream([event.track]);

        if (!isUnmountedRef.current) {
          setRemoteStreams((prev) => ({
            ...prev,
            [peerSocketId]: streamToPlay,
          }));
        }

        attachSpeakingAnalyser(peerSocketId, streamToPlay);
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" && typeof pc.restartIce === "function") {
          pc.restartIce();
        }
      };

      return entry;
    },
    [roomId, socket, attachSpeakingAnalyser]
  );

  const attachLocalTrackToPeer = useCallback(async (entry) => {
    const localStream = localStreamRef.current;
    const localTrack = localStream ? localStream.getAudioTracks()[0] : null;
    if (!localTrack) return;

    if (entry.audioSender) {
      const transceiver = entry.pc
        .getTransceivers()
        .find((t) => t.sender === entry.audioSender);
      if (transceiver && transceiver.direction !== "sendrecv") {
        transceiver.direction = "sendrecv";
      }
      if (entry.audioSender.track !== localTrack) {
        await entry.audioSender.replaceTrack(localTrack);
        if (typeof entry.audioSender.setStreams === "function") {
          entry.audioSender.setStreams(localStream);
        }
      }
      return;
    }

    entry.audioSender = entry.pc.addTrack(localTrack, localStream);
  }, []);

  const initiateConnectionIfOwner = useCallback(
    async (peerSocketId) => {
      const entry = createPeerEntry(peerSocketId);
      if (!entry.isInitiator || entry.offerSent) return;

      entry.offerSent = true;
      try {
        const localStream = localStreamRef.current;
        const localTrack = localStream ? localStream.getAudioTracks()[0] : null;

        if (localTrack) {
          entry.audioSender = entry.pc.addTrack(localTrack, localStream);
        } else {
          const transceiver = entry.pc.addTransceiver("audio", {
            direction: "sendrecv",
          });
          entry.audioSender = transceiver.sender;
        }

        const offer = await entry.pc.createOffer();
        await entry.pc.setLocalDescription(offer);

        socket.emit("voice-signal", {
          roomId,
          to: peerSocketId,
          description: entry.pc.localDescription,
        });
      } catch {
        entry.offerSent = false;
      }
    },
    [createPeerEntry, roomId, socket]
  );

  const unlockVoiceAudio = useCallback(() => {
    ensureAudioContext();
    setAudioPlaybackBlocked(false);
  }, [ensureAudioContext]);

  const toggleVoiceAudio = useCallback(() => {
    ensureAudioContext();
    if (audioPlaybackBlocked) {
      setAudioPlaybackBlocked(false);
      setIsVoiceAudioMuted(false);
      return;
    }
    setIsVoiceAudioMuted((prev) => !prev);
  }, [ensureAudioContext, audioPlaybackBlocked]);

  const joinVoice = useCallback(
    async ({ startMuted = true, acquireMic = false } = {}) => {
      if (isVoiceJoinedRef.current || isConnectingVoiceRef.current) return;

      isConnectingVoiceRef.current = true;
      setIsConnectingVoice(true);
      setVoiceNotice("");
      ensureAudioContext();

      try {
        let stream = null;
        let errorMessage = "";

        if (acquireMic) {
          const result = await acquireMicStream();
          stream = result.stream;
          errorMessage = result.errorMessage;
        }

        if (isUnmountedRef.current) {
          if (stream) {
            stream.getTracks().forEach((track) => track.stop());
          }
          return;
        }

        if (stream) {
          const shouldMute = Boolean(startMuted);
          stream.getAudioTracks().forEach((track) => {
            track.enabled = !shouldMute;
          });
          localStreamRef.current = stream;
          isMicMutedRef.current = shouldMute;
          setHasMicStream(true);
          setIsMicMuted(shouldMute);
          attachSpeakingAnalyser("self", stream);
        } else {
          localStreamRef.current = null;
          isMicMutedRef.current = true;
          setHasMicStream(false);
          setIsMicMuted(true);
          if (acquireMic && errorMessage) {
            setVoiceNotice(errorMessage);
          }
        }

        isVoiceJoinedRef.current = true;
        setIsVoiceConnected(true);

        socket.emit("voice-join", {
          roomId,
          isMuted: isMicMutedRef.current,
        });
      } finally {
        isConnectingVoiceRef.current = false;
        if (!isUnmountedRef.current) {
          setIsConnectingVoice(false);
        }
      }
    },
    [ensureAudioContext, acquireMicStream, attachSpeakingAnalyser, socket, roomId]
  );

  const leaveVoice = useCallback(() => {
    const wasJoined = isVoiceJoinedRef.current;
    cleanupAllVoiceResources();
    setIsVoiceConnected(false);
    setIsConnectingVoice(false);
    setHasMicStream(false);
    setIsMicMuted(true);
    setVoicePeers([]);
    setRemoteStreams({});
    setSpeakingIds({});
    setAudioPlaybackBlocked(false);

    if (wasJoined) {
      socket.emit("voice-leave", { roomId });
    }
  }, [cleanupAllVoiceResources, socket, roomId]);

  const toggleMicMute = useCallback(async () => {
    ensureAudioContext();
    setAudioPlaybackBlocked(false);

    if (!isVoiceJoinedRef.current) {
      await joinVoice({ startMuted: false, acquireMic: true });
      return;
    }

    if (!localStreamRef.current) {
      if (isConnectingVoiceRef.current) return;
      isConnectingVoiceRef.current = true;
      setIsConnectingVoice(true);

      try {
        const { stream, errorMessage } = await acquireMicStream();
        if (isUnmountedRef.current) {
          if (stream) stream.getTracks().forEach((track) => track.stop());
          return;
        }

        if (!stream) {
          setVoiceNotice(errorMessage || "Microphone unavailable.");
          return;
        }

        localStreamRef.current = stream;
        setHasMicStream(true);
        setVoiceNotice("");
        attachSpeakingAnalyser("self", stream);

        await Promise.all(
          Array.from(peersRef.current.values()).map((entry) =>
            attachLocalTrackToPeer(entry)
          )
        );

        isMicMutedRef.current = false;
        setIsMicMuted(false);
        socket.emit("voice-toggle-mute", { roomId, isMuted: false });
      } finally {
        isConnectingVoiceRef.current = false;
        if (!isUnmountedRef.current) {
          setIsConnectingVoice(false);
        }
      }
      return;
    }

    const nextMuted = !isMicMutedRef.current;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });

    isMicMutedRef.current = nextMuted;
    setIsMicMuted(nextMuted);

    if (nextMuted) {
      setSpeakingIds((prev) => {
        if (!prev.self) return prev;
        const next = { ...prev };
        delete next.self;
        return next;
      });
    }

    socket.emit("voice-toggle-mute", {
      roomId,
      isMuted: nextMuted,
    });
  }, [
    ensureAudioContext,
    joinVoice,
    acquireMicStream,
    attachSpeakingAnalyser,
    attachLocalTrackToPeer,
    socket,
    roomId,
  ]);

  // Socket signaling listeners for WebRTC voice mesh
  useEffect(() => {
    const handleVoicePeers = ({ peers }) => {
      if (!isVoiceJoinedRef.current) return;
      const list = Array.isArray(peers) ? peers : [];
      setVoicePeers(list);
      list.forEach((peer) => {
        void initiateConnectionIfOwner(peer.socketId);
      });
    };

    const handleVoiceUserJoined = (peer) => {
      if (!peer?.socketId || !isVoiceJoinedRef.current) return;

      setVoicePeers((prev) => {
        const exists = prev.some((item) => item.socketId === peer.socketId);
        if (exists) {
          return prev.map((item) =>
            item.socketId === peer.socketId ? { ...item, ...peer } : item
          );
        }
        return [...prev, peer];
      });

      void initiateConnectionIfOwner(peer.socketId);
    };

    const handleVoiceUserLeft = ({ socketId: leftId }) => {
      if (!leftId) return;
      closePeerConnection(leftId);
      setVoicePeers((prev) => prev.filter((peer) => peer.socketId !== leftId));
      setSpeakingIds((prev) => {
        if (!prev[leftId]) return prev;
        const next = { ...prev };
        delete next[leftId];
        return next;
      });
    };

    const handleVoiceMuteUpdated = ({ socketId: targetId, isMuted: peerMuted }) => {
      if (!targetId) return;
      setVoicePeers((prev) =>
        prev.map((peer) =>
          peer.socketId === targetId
            ? { ...peer, isMuted: Boolean(peerMuted) }
            : peer
        )
      );
    };

    const handleVoiceSignal = async ({ from, description, candidate }) => {
      if (!from || !isVoiceJoinedRef.current) return;

      const entry = createPeerEntry(from);
      const { pc } = entry;

      try {
        if (description) {
          await pc.setRemoteDescription(description);

          if (description.type === "offer") {
            const audioTransceiver = pc
              .getTransceivers()
              .find((t) => t.receiver?.track?.kind === "audio");

            const localStream = localStreamRef.current;
            const localTrack = localStream ? localStream.getAudioTracks()[0] : null;

            if (audioTransceiver) {
              audioTransceiver.direction = "sendrecv";
              entry.audioSender = audioTransceiver.sender;
              if (localTrack) {
                await audioTransceiver.sender.replaceTrack(localTrack);
                if (typeof audioTransceiver.sender.setStreams === "function") {
                  audioTransceiver.sender.setStreams(localStream);
                }
              }
            } else if (localTrack) {
              entry.audioSender = pc.addTrack(localTrack, localStream);
            }

            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);

            socket.emit("voice-signal", {
              roomId,
              to: from,
              description: pc.localDescription,
            });
          }

          while (entry.pendingCandidates.length > 0) {
            const queued = entry.pendingCandidates.shift();
            try {
              await pc.addIceCandidate(queued);
            } catch {
              // Ignore invalid queued ICE candidates
            }
          }
        } else if (candidate) {
          if (!pc.remoteDescription) {
            entry.pendingCandidates.push(candidate);
            return;
          }
          try {
            await pc.addIceCandidate(candidate);
          } catch {
            // Ignore transient ICE candidate failures
          }
        }
      } catch {
        // Ignore transient signaling errors
      }
    };

    socket.on("voice-peers", handleVoicePeers);
    socket.on("voice-user-joined", handleVoiceUserJoined);
    socket.on("voice-user-left", handleVoiceUserLeft);
    socket.on("voice-mute-updated", handleVoiceMuteUpdated);
    socket.on("voice-signal", handleVoiceSignal);

    return () => {
      socket.off("voice-peers", handleVoicePeers);
      socket.off("voice-user-joined", handleVoiceUserJoined);
      socket.off("voice-user-left", handleVoiceUserLeft);
      socket.off("voice-mute-updated", handleVoiceMuteUpdated);
      socket.off("voice-signal", handleVoiceSignal);
    };
  }, [
    socket,
    roomId,
    createPeerEntry,
    initiateConnectionIfOwner,
    closePeerConnection,
  ]);

  // Poll speaking levels so UI can highlight active speakers
  useEffect(() => {
    if (!isVoiceConnected) return;

    const timer = setInterval(() => {
      const nextSpeaking = {};

      analysersRef.current.forEach(({ analyser, dataArray }, id) => {
        if (id === "self" && isMicMutedRef.current) return;

        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          sum += dataArray[i];
        }
        const average = sum / dataArray.length;
        if (average > 12) {
          nextSpeaking[id] = true;
        }
      });

      setSpeakingIds((prev) => {
        const prevKeys = Object.keys(prev);
        const nextKeys = Object.keys(nextSpeaking);
        if (
          prevKeys.length === nextKeys.length &&
          prevKeys.every((key) => nextSpeaking[key])
        ) {
          return prev;
        }
        return nextSpeaking;
      });
    }, 150);

    return () => clearInterval(timer);
  }, [isVoiceConnected]);

  // Auto-enable voice chat once room state is confirmed, and clean up if room closes
  useEffect(() => {
    if (!isRoomReady) {
      hasAutoJoinedRef.current = false;
      if (isVoiceJoinedRef.current) {
        const timer = setTimeout(() => {
          leaveVoice();
        }, 0);
        return () => clearTimeout(timer);
      }
      return;
    }

    if (hasAutoJoinedRef.current) return;
    const timer = setTimeout(() => {
      hasAutoJoinedRef.current = true;
      void joinVoice({ startMuted: true, acquireMic: false });
    }, 0);
    return () => clearTimeout(timer);
  }, [isRoomReady, joinVoice, leaveVoice]);

  // Cleanup on unmount
  useEffect(() => {
    isUnmountedRef.current = false;

    return () => {
      isUnmountedRef.current = true;
      const wasJoined = isVoiceJoinedRef.current;
      cleanupAllVoiceResources();
      if (wasJoined) {
        socket.emit("voice-leave", { roomId });
      }
    };
  }, [cleanupAllVoiceResources, socket, roomId]);

  return {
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
    unlockVoiceAudio,
  };
}
