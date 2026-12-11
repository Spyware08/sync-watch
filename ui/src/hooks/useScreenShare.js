import { useCallback, useEffect, useRef, useState } from "react";

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ],
};

function getFriendlyScreenShareError(error) {
  if (!error) return "Could not start screen sharing.";
  if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
    return "Screen share permission was denied or cancelled.";
  }
  if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
    return "No screen or window available to share.";
  }
  if (error.name === "NotReadableError" || error.name === "TrackStartError") {
    return "Selected screen or window could not be captured.";
  }
  if (error.name === "AbortError") {
    return "";
  }
  return "Screen sharing failed. Please try again.";
}

/**
 * WebRTC 1-to-many screen sharing hook (sharer broadcasts display media to room viewers).
 */
export function useScreenShare({ roomId, socket, isRoomReady, selfSocketId }) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isSharingLocal, setIsSharingLocal] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [screenSharerId, setScreenSharerId] = useState(null);
  const [sharerIsAdmin, setSharerIsAdmin] = useState(false);
  const [screenHasAudio, setScreenHasAudio] = useState(false);
  const [screenError, setScreenError] = useState("");
  const [screenNotice, setScreenNotice] = useState("");

  const localStreamRef = useRef(null);
  const isSharingLocalRef = useRef(false);
  const sharerPeersRef = useRef(new Map());
  const viewerEntryRef = useRef(null);
  const selfSocketIdRef = useRef(selfSocketId || "");
  const isUnmountedRef = useRef(false);

  useEffect(() => {
    selfSocketIdRef.current = selfSocketId || socket.id || "";
  }, [selfSocketId, socket]);

  const closePeerEntry = useCallback((entry) => {
    if (!entry?.pc) return;
    try {
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.close();
    } catch {
      // Ignore close errors
    }
  }, []);

  const closeAllSharerPeers = useCallback(() => {
    sharerPeersRef.current.forEach((entry) => closePeerEntry(entry));
    sharerPeersRef.current.clear();
  }, [closePeerEntry]);

  const closeViewerPeer = useCallback(() => {
    if (viewerEntryRef.current) {
      closePeerEntry(viewerEntryRef.current);
      viewerEntryRef.current = null;
    }
    if (!isUnmountedRef.current) {
      setRemoteStream(null);
    }
  }, [closePeerEntry]);

  const stopLocalCapture = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      localStreamRef.current = null;
    }
    closeAllSharerPeers();
    isSharingLocalRef.current = false;

    if (!isUnmountedRef.current) {
      setLocalStream(null);
      setIsSharingLocal(false);
    }
  }, [closeAllSharerPeers]);

  const stopScreenShare = useCallback(() => {
    const wasSharing = isSharingLocalRef.current;
    stopLocalCapture();

    if (!isUnmountedRef.current) {
      setIsScreenSharing(false);
      setScreenSharerId(null);
      setSharerIsAdmin(false);
      setScreenHasAudio(false);
      setScreenError("");
    }

    if (wasSharing) {
      socket.emit("screen-share-stop", { roomId });
    }
  }, [stopLocalCapture, socket, roomId]);

  const syncInitialShareState = useCallback(
    ({
      isScreenSharing: active,
      screenSharerId: sharerId,
      screenHasAudio: hasAudio,
    }) => {
      setIsScreenSharing(Boolean(active));
      setScreenSharerId(sharerId || null);
      setScreenHasAudio(Boolean(hasAudio));
    },
    []
  );

  const isSecure =
    typeof window !== "undefined" ? Boolean(window.isSecureContext) : true;
  const canBroadcastScreen =
    isSecure &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getDisplayMedia === "function";

  const startStreamBroadcast = useCallback(
    (stream, { warnIfNoAudio = false } = {}) => {
      if (!stream) return;

      closeViewerPeer();
      stopLocalCapture();

      const hasAudio = stream.getAudioTracks().length > 0;
      const myId = selfSocketIdRef.current || socket.id || "";

      if (!hasAudio && warnIfNoAudio) {
        setScreenNotice(
          "No audio was included in your screen share. To send video audio to others, choose a Browser Tab or Entire Screen and turn on 'Share audio' (single app windows do not share audio) — or use Share Local Video."
        );
      } else {
        setScreenNotice("");
      }

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          stopScreenShare();
        };
      }

      localStreamRef.current = stream;
      isSharingLocalRef.current = true;
      setLocalStream(stream);
      setIsSharingLocal(true);
      setIsScreenSharing(true);
      setScreenSharerId(myId);
      setScreenHasAudio(hasAudio);

      socket.emit("screen-share-start", {
        roomId,
        hasAudio,
      });
    },
    [closeViewerPeer, stopLocalCapture, stopScreenShare, socket, roomId]
  );

  const startScreenShare = useCallback(async () => {
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setScreenError("Screen sharing requires an HTTPS connection.");
      return;
    }

    if (
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getDisplayMedia !== "function"
    ) {
      setScreenError(
        "Screen sharing is not supported on mobile browsers. Open on a desktop browser to share your screen — you can still watch shared screens here."
      );
      return;
    }

    setScreenError("");
    setScreenNotice("");

    try {
      const baseDisplayOptions = {
        video: { cursor: "always" },
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        systemAudio: "include",
      };

      let stream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          ...baseDisplayOptions,
          windowAudio: "window",
        });
      } catch (err) {
        if (err?.name !== "TypeError") throw err;
        try {
          stream = await navigator.mediaDevices.getDisplayMedia({
            ...baseDisplayOptions,
            windowAudio: "system",
          });
        } catch (fallbackErr) {
          if (fallbackErr?.name !== "TypeError") throw fallbackErr;
          stream = await navigator.mediaDevices.getDisplayMedia(
            baseDisplayOptions
          );
        }
      }

      if (isUnmountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      startStreamBroadcast(stream, { warnIfNoAudio: true });
    } catch (error) {
      const message = getFriendlyScreenShareError(error);
      if (message) {
        setScreenError(message);
      }
    }
  }, [startStreamBroadcast]);

  const startCustomStreamShare = useCallback(
    (stream) => {
      setScreenError("");
      setScreenNotice("");
      startStreamBroadcast(stream, { warnIfNoAudio: false });
    },
    [startStreamBroadcast]
  );

  const createSharerPeerAndSendOffer = useCallback(
    async (viewerId) => {
      const stream = localStreamRef.current;
      if (!isSharingLocalRef.current || !stream || !viewerId) return;

      const existing = sharerPeersRef.current.get(viewerId);
      if (existing) {
        closePeerEntry(existing);
        sharerPeersRef.current.delete(viewerId);
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);
      const entry = { pc, pendingCandidates: [] };
      sharerPeersRef.current.set(viewerId, entry);

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      pc.onicecandidate = ({ candidate }) => {
        if (!candidate) return;
        socket.emit("screen-signal", {
          roomId,
          to: viewerId,
          candidate,
        });
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === "failed" &&
          typeof pc.restartIce === "function"
        ) {
          pc.restartIce();
        }
      };

      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        socket.emit("screen-signal", {
          roomId,
          to: viewerId,
          description: pc.localDescription,
        });
      } catch {
        // Ignore transient offer creation errors
      }
    },
    [closePeerEntry, roomId, socket]
  );

  // Socket signaling listeners for screen sharing
  useEffect(() => {
    const handleScreenShareStarted = ({ sharerId, isAdmin, hasAudio }) => {
      const myId = selfSocketIdRef.current || socket.id || "";
      setScreenError("");
      setIsScreenSharing(true);
      setScreenSharerId(sharerId || null);
      setSharerIsAdmin(Boolean(isAdmin));
      setScreenHasAudio(Boolean(hasAudio));

      if (sharerId !== myId) {
        closeViewerPeer();
        setScreenNotice("");
      }
    };

    const handleScreenShareStopped = ({ sharerId, replacedBy }) => {
      const myId = selfSocketIdRef.current || socket.id || "";

      if (isSharingLocalRef.current && sharerId === myId) {
        stopLocalCapture();
        if (replacedBy) {
          setScreenNotice("Host took over screen sharing.");
        }
      }

      closeViewerPeer();

      if (!replacedBy) {
        setIsScreenSharing(false);
        setScreenSharerId(null);
        setSharerIsAdmin(false);
        setScreenHasAudio(false);
      }
    };

    const handleScreenShareError = ({ message }) => {
      if (isSharingLocalRef.current) {
        stopLocalCapture();
      }
      setScreenError(message || "Could not start screen share.");
    };

    const handleScreenViewerJoined = ({ viewerId }) => {
      void createSharerPeerAndSendOffer(viewerId);
    };

    const handleScreenViewerLeft = ({ viewerId }) => {
      const entry = sharerPeersRef.current.get(viewerId);
      if (entry) {
        closePeerEntry(entry);
        sharerPeersRef.current.delete(viewerId);
      }
    };

    const handleScreenSignal = async ({ from, description, candidate }) => {
      if (!from) return;

      // Sharer handling answer/ICE from a viewer
      if (isSharingLocalRef.current) {
        const entry = sharerPeersRef.current.get(from);
        if (!entry) return;

        try {
          if (description) {
            await entry.pc.setRemoteDescription(description);
            while (entry.pendingCandidates.length > 0) {
              const queued = entry.pendingCandidates.shift();
              try {
                await entry.pc.addIceCandidate(queued);
              } catch {
                // Ignore invalid ICE candidate
              }
            }
          } else if (candidate) {
            if (!entry.pc.remoteDescription) {
              entry.pendingCandidates.push(candidate);
            } else {
              await entry.pc.addIceCandidate(candidate);
            }
          }
        } catch {
          // Ignore transient signaling errors
        }
        return;
      }

      // Viewer handling offer/ICE from the sharer
      if (!viewerEntryRef.current || viewerEntryRef.current.sharerId !== from) {
        closeViewerPeer();
        const pc = new RTCPeerConnection(ICE_SERVERS);
        const entry = {
          sharerId: from,
          pc,
          pendingCandidates: [],
          fallbackStream: null,
        };
        viewerEntryRef.current = entry;

        pc.onicecandidate = ({ candidate: iceCandidate }) => {
          if (!iceCandidate) return;
          socket.emit("screen-signal", {
            roomId,
            to: from,
            candidate: iceCandidate,
          });
        };

        pc.ontrack = (event) => {
          if (isUnmountedRef.current) return;
          if (event.streams && event.streams[0]) {
            setRemoteStream(new MediaStream(event.streams[0].getTracks()));
          } else {
            if (!entry.fallbackStream) {
              entry.fallbackStream = new MediaStream();
            }
            entry.fallbackStream.addTrack(event.track);
            setRemoteStream(new MediaStream(entry.fallbackStream.getTracks()));
          }
        };

        pc.onconnectionstatechange = () => {
          if (
            pc.connectionState === "failed" &&
            typeof pc.restartIce === "function"
          ) {
            pc.restartIce();
          }
        };
      }

      const viewerEntry = viewerEntryRef.current;
      const { pc } = viewerEntry;

      try {
        if (description) {
          await pc.setRemoteDescription(description);

          if (description.type === "offer") {
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);

            socket.emit("screen-signal", {
              roomId,
              to: from,
              description: pc.localDescription,
            });
          }

          while (viewerEntry.pendingCandidates.length > 0) {
            const queued = viewerEntry.pendingCandidates.shift();
            try {
              await pc.addIceCandidate(queued);
            } catch {
              // Ignore invalid queued ICE candidates
            }
          }
        } else if (candidate) {
          if (!pc.remoteDescription) {
            viewerEntry.pendingCandidates.push(candidate);
          } else {
            await pc.addIceCandidate(candidate);
          }
        }
      } catch {
        // Ignore transient signaling errors
      }
    };

    socket.on("screen-share-started", handleScreenShareStarted);
    socket.on("screen-share-stopped", handleScreenShareStopped);
    socket.on("screen-share-error", handleScreenShareError);
    socket.on("screen-viewer-joined", handleScreenViewerJoined);
    socket.on("screen-viewer-left", handleScreenViewerLeft);
    socket.on("screen-signal", handleScreenSignal);

    return () => {
      socket.off("screen-share-started", handleScreenShareStarted);
      socket.off("screen-share-stopped", handleScreenShareStopped);
      socket.off("screen-share-error", handleScreenShareError);
      socket.off("screen-viewer-joined", handleScreenViewerJoined);
      socket.off("screen-viewer-left", handleScreenViewerLeft);
      socket.off("screen-signal", handleScreenSignal);
    };
  }, [
    socket,
    roomId,
    closePeerEntry,
    closeViewerPeer,
    stopLocalCapture,
    createSharerPeerAndSendOffer,
  ]);

  // Request screen stream whenever room is ready and someone else is sharing
  useEffect(() => {
    const myId = selfSocketId || socket.id || "";
    if (
      !isRoomReady ||
      !isScreenSharing ||
      !screenSharerId ||
      screenSharerId === myId ||
      isSharingLocalRef.current
    ) {
      return;
    }

    socket.emit("screen-viewer-ready", { roomId });
  }, [isRoomReady, isScreenSharing, screenSharerId, selfSocketId, socket, roomId]);

  // Clean up on room disconnect or unmount
  useEffect(() => {
    if (!isRoomReady) {
      stopLocalCapture();
      closeViewerPeer();
    }
  }, [isRoomReady, stopLocalCapture, closeViewerPeer]);

  useEffect(() => {
    isUnmountedRef.current = false;

    return () => {
      isUnmountedRef.current = true;
      const wasSharing = isSharingLocalRef.current;
      stopLocalCapture();
      closeViewerPeer();
      if (wasSharing) {
        socket.emit("screen-share-stop", { roomId });
      }
    };
  }, [stopLocalCapture, closeViewerPeer, socket, roomId]);

  return {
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
    isSecureContext: isSecure,
    setScreenError,
    setScreenNotice,
    syncInitialShareState,
    startScreenShare,
    startCustomStreamShare,
    stopScreenShare,
  };
}
