import { verifyAuthToken } from "../middleware/auth.js";

const rooms = {};

const getRoomList = () =>
  Object.keys(rooms).map((roomId) => ({
    roomId,
    roomType: rooms[roomId].roomType || "watch",
    videoUrl: rooms[roomId].videoUrl,
    videoType: rooms[roomId].videoType,
    memberCount: rooms[roomId].members.length,
    isPlaying: rooms[roomId].isPlaying,
    isScreenSharing: Boolean(rooms[roomId].isScreenSharing),
    isFull: rooms[roomId].members.length >= 4,
  }));

const emitRoomList = (io) => {
  io.emit("room-list", getRoomList());
};

const getVoiceMembersList = (room) =>
  Object.entries(room.voiceMembers || {}).map(([socketId, info]) => ({
    socketId,
    isMuted: Boolean(info.isMuted),
    isAdmin: room.adminSocketId === socketId,
  }));

const getPendingRequestsList = (room) =>
  Object.values(room.pendingRequests || {}).sort(
    (a, b) => a.requestedAt - b.requestedAt
  );

const buildRoomStatePayload = (roomId, room, socketId) => ({
  roomId,
  roomType: room.roomType || "watch",
  selfSocketId: socketId,
  videoUrl: room.videoUrl,
  videoType: room.videoType,
  currentTime: room.currentTime,
  isPlaying: room.isPlaying,
  isAdmin: room.adminSocketId === socketId,
  memberCount: room.members.length,
  memberControl: room.memberControl,
  isScreenSharing: Boolean(room.isScreenSharing),
  screenSharerId: room.screenSharerId || null,
  screenHasAudio: Boolean(room.screenHasAudio),
  voiceMembers: getVoiceMembersList(room),
  pendingRequests:
    room.adminSocketId === socketId ? getPendingRequestsList(room) : [],
});

const removePendingRequest = (io, room, socketId) => {
  if (!room?.pendingRequests?.[socketId]) return false;
  delete room.pendingRequests[socketId];
  if (room.adminSocketId) {
    io.to(room.adminSocketId).emit("join-requests-updated", {
      requests: getPendingRequestsList(room),
    });
  }
  return true;
};

const removeVoiceMember = (io, roomId, room, socketId) => {
  if (!room?.voiceMembers?.[socketId]) return;
  delete room.voiceMembers[socketId];
  io.to(roomId).emit("voice-user-left", { socketId });
};

const handleMemberDeparture = (io, roomId, room, socketId, closeMessage) => {
  if (room.adminSocketId === socketId) {
    io.to(roomId).emit("room-closed", { message: closeMessage });
    Object.keys(room.pendingRequests || {}).forEach((pendingId) => {
      io.to(pendingId).emit("room-closed", { message: closeMessage });
    });
    delete rooms[roomId];
    emitRoomList(io);
    return;
  }

  const wasMember = room.members.includes(socketId);
  removePendingRequest(io, room, socketId);
  if (!wasMember) return;

  removeVoiceMember(io, roomId, room, socketId);
  room.members = room.members.filter((id) => id !== socketId);

  if (room.screenSharerId === socketId) {
    room.isScreenSharing = false;
    room.screenSharerId = null;
    room.screenHasAudio = false;
    io.to(roomId).emit("screen-share-stopped", { sharerId: socketId });
  } else if (room.isScreenSharing && room.screenSharerId) {
    io.to(room.screenSharerId).emit("screen-viewer-left", {
      viewerId: socketId,
    });
  }

  io.to(roomId).emit("member-count", {
    count: room.members.length,
  });

  emitRoomList(io);
};

const setupWatchRoomSocket = (io) => {
  io.use((socket, next) => {
    const rawToken = socket.handshake.auth?.token;
    const token = typeof rawToken === "string" ? rawToken.trim() : "";

    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      socket.user = verifyAuthToken(token);
      return next();
    } catch {
      return next(new Error("Invalid or expired session token"));
    }
  });

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id, socket.user?.email || "");

    // Send all available rooms
    socket.on("get-rooms", () => {
      socket.emit("room-list", getRoomList());
    });

    // Create Room
    socket.on(
      "create-room",
      ({
        roomId,
        roomType,
        videoUrl = "",
        videoType = "cloudinary",
        memberControl = false,
      }) => {
        if (rooms[roomId]) {
          return socket.emit("room-error", {
            message: "Room already exists",
          });
        }

        const resolvedVideoType =
          roomType === "screenshare" || videoType === "screenshare"
            ? "screenshare"
            : videoType;
        const resolvedRoomType =
          resolvedVideoType === "screenshare" ? "screenshare" : "watch";

        rooms[roomId] = {
          adminSocketId: socket.id,
          roomType: resolvedRoomType,
          videoUrl: resolvedRoomType === "screenshare" ? "" : videoUrl,
          videoType: resolvedVideoType,
          currentTime: 0,
          isPlaying: false,
          memberControl: Boolean(memberControl),
          isScreenSharing: false,
          screenSharerId: null,
          screenHasAudio: false,
          members: [socket.id],
          pendingRequests: {},
          voiceMembers: {},
        };

        socket.join(roomId);

        emitRoomList(io);

        socket.emit("room-created", {
          roomId,
          roomType: resolvedRoomType,
          room: rooms[roomId],
        });
      }
    );

    // Join Room (existing members enter immediately; new guests wait for host approval)
    socket.on("join-room", ({ roomId, name }) => {
      const room = rooms[roomId];

      if (!room) {
        return socket.emit("room-error", {
          message: "Room not found",
        });
      }

      if (room.members.includes(socket.id)) {
        socket.join(roomId);
        socket.emit("room-state", buildRoomStatePayload(roomId, room, socket.id));
        io.to(roomId).emit("member-count", {
          count: room.members.length,
        });
        emitRoomList(io);
        return;
      }

      if (room.members.length >= 4) {
        return socket.emit("room-error", {
          message: "Room is full. Maximum 4 users allowed.",
        });
      }

      const requesterName =
        typeof name === "string" && name.trim()
          ? name.trim().slice(0, 32)
          : socket.user?.name?.trim()?.slice(0, 32) || "Guest";

      room.pendingRequests[socket.id] = {
        socketId: socket.id,
        name: requesterName,
        requestedAt: Date.now(),
      };

      socket.emit("join-request-pending", {
        roomId,
        roomType: room.roomType || "watch",
      });

      io.to(room.adminSocketId).emit("join-requests-updated", {
        requests: getPendingRequestsList(room),
      });
    });

    // Host approves or declines a pending join request
    socket.on("respond-join-request", ({ roomId, targetSocketId, allow }) => {
      const room = rooms[roomId];
      if (!room || room.adminSocketId !== socket.id) return;
      if (!targetSocketId || !room.pendingRequests?.[targetSocketId]) return;

      const pendingRequest = room.pendingRequests[targetSocketId];
      delete room.pendingRequests[targetSocketId];

      io.to(room.adminSocketId).emit("join-requests-updated", {
        requests: getPendingRequestsList(room),
      });

      if (!allow) {
        io.to(targetSocketId).emit("join-request-denied", {
          roomId,
          message: "The host declined your request to join this room.",
        });
        return;
      }

      if (room.members.length >= 4) {
        io.to(targetSocketId).emit("room-error", {
          message: "Room is full. Maximum 4 users allowed.",
        });
        return;
      }

      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (!targetSocket) return;

      if (!room.members.includes(targetSocketId)) {
        room.members.push(targetSocketId);
      }

      targetSocket.join(roomId);
      targetSocket.emit(
        "room-state",
        buildRoomStatePayload(roomId, room, targetSocketId)
      );

      targetSocket.to(roomId).emit("member-joined", {
        socketId: targetSocketId,
        name: pendingRequest.name || targetSocket.user?.name || "A user",
        memberCount: room.members.length,
      });

      io.to(roomId).emit("member-count", {
        count: room.members.length,
      });

      emitRoomList(io);
    });

    // Requester cancels their pending join request
    socket.on("cancel-join-request", ({ roomId }) => {
      const room = rooms[roomId];
      if (!room) return;
      removePendingRequest(io, room, socket.id);
    });

    // Play
    socket.on("admin-play", ({ roomId, currentTime }) => {
      const room = rooms[roomId];

      if (!room || (
        room.adminSocketId !== socket.id &&
        !room.memberControl
      )) return;
      // if (!room || room.adminSocketId !== socket.id) return;

      room.currentTime = currentTime;
      room.isPlaying = true;

      // socket.to(roomId).emit("sync-pause", { currentTime });
      io.to(roomId).emit("sync-play", { currentTime });


      emitRoomList(io);
    });

    // Pause
    socket.on("admin-pause", ({ roomId, currentTime }) => {
      const room = rooms[roomId];

      // if (!room || room.adminSocketId !== socket.id) return;
      if (!room || (
        room.adminSocketId !== socket.id &&
        !room.memberControl
      )) return;

      room.currentTime = currentTime;
      room.isPlaying = false;

      io.to(roomId).emit("sync-pause", { currentTime });

      emitRoomList(io);
    });

    socket.on("toggle-member-control", ({ roomId, allow }) => {
      const room = rooms[roomId];

      if (!room) return;

      // Only admin can change this setting
      if (room.adminSocketId !== socket.id) return;

      room.memberControl = allow;

      io.to(roomId).emit("member-control-updated", {
        allow,
      });
    });

    // Seek
    socket.on("admin-seek", ({ roomId, currentTime }) => {
      const room = rooms[roomId];

      if (!room || (
        room.adminSocketId !== socket.id &&
        !room.memberControl
      )) return;
      // if (!room || room.adminSocketId !== socket.id) return;

      room.currentTime = currentTime;

      io.to(roomId).emit("sync-seek", { currentTime });
    });

    // Time Update
    socket.on("admin-time-update", ({ roomId, currentTime }) => {
      const room = rooms[roomId];

      if (!room || room.adminSocketId !== socket.id) return;

      room.currentTime = currentTime;

      socket.to(roomId).emit("sync-time-update", { currentTime });
    });

    // Voice Chat Signaling
    socket.on("voice-join", ({ roomId, isMuted = false }) => {
      const room = rooms[roomId];

      if (!room || !room.members.includes(socket.id)) return;

      room.voiceMembers[socket.id] = { isMuted: Boolean(isMuted) };

      const peers = getVoiceMembersList(room).filter(
        (member) => member.socketId !== socket.id
      );

      socket.emit("voice-peers", { peers });
      socket.to(roomId).emit("voice-user-joined", {
        socketId: socket.id,
        isMuted: Boolean(isMuted),
        isAdmin: room.adminSocketId === socket.id,
      });
    });

    socket.on("voice-leave", ({ roomId }) => {
      const room = rooms[roomId];
      if (!room) return;

      removeVoiceMember(io, roomId, room, socket.id);
    });

    socket.on("voice-signal", ({ roomId, to, description, candidate }) => {
      const room = rooms[roomId];

      if (
        !room ||
        !to ||
        !room.members.includes(socket.id) ||
        !room.members.includes(to)
      ) {
        return;
      }

      io.to(to).emit("voice-signal", {
        from: socket.id,
        description,
        candidate,
      });
    });

    socket.on("voice-toggle-mute", ({ roomId, isMuted }) => {
      const room = rooms[roomId];

      if (!room || !room.voiceMembers?.[socket.id]) return;

      room.voiceMembers[socket.id].isMuted = Boolean(isMuted);

      io.to(roomId).emit("voice-mute-updated", {
        socketId: socket.id,
        isMuted: Boolean(isMuted),
      });
    });

    // Screen Share Signaling
    socket.on("screen-share-start", ({ roomId, hasAudio = false }) => {
      const room = rooms[roomId];

      if (!room || !room.members.includes(socket.id)) return;

      const isAllowed =
        room.adminSocketId === socket.id || Boolean(room.memberControl);
      if (!isAllowed) {
        return socket.emit("screen-share-error", {
          message: "Only the host can share their screen right now.",
        });
      }

      if (room.screenSharerId && room.screenSharerId !== socket.id) {
        if (room.adminSocketId !== socket.id) {
          return socket.emit("screen-share-error", {
            message: "Another participant is already sharing their screen.",
          });
        }

        const previousSharerId = room.screenSharerId;
        io.to(roomId).emit("screen-share-stopped", {
          sharerId: previousSharerId,
          replacedBy: socket.id,
        });
      }

      room.isScreenSharing = true;
      room.screenSharerId = socket.id;
      room.screenHasAudio = Boolean(hasAudio);

      io.to(roomId).emit("screen-share-started", {
        sharerId: socket.id,
        isAdmin: room.adminSocketId === socket.id,
        hasAudio: Boolean(hasAudio),
      });

      emitRoomList(io);
    });

    socket.on("screen-share-stop", ({ roomId }) => {
      const room = rooms[roomId];
      if (!room || room.screenSharerId !== socket.id) return;

      room.isScreenSharing = false;
      room.screenSharerId = null;
      room.screenHasAudio = false;

      io.to(roomId).emit("screen-share-stopped", {
        sharerId: socket.id,
      });

      emitRoomList(io);
    });

    socket.on("screen-viewer-ready", ({ roomId }) => {
      const room = rooms[roomId];
      if (
        !room ||
        !room.members.includes(socket.id) ||
        !room.isScreenSharing ||
        !room.screenSharerId ||
        room.screenSharerId === socket.id
      ) {
        return;
      }

      io.to(room.screenSharerId).emit("screen-viewer-joined", {
        viewerId: socket.id,
      });
    });

    socket.on("screen-signal", ({ roomId, to, description, candidate }) => {
      const room = rooms[roomId];

      if (
        !room ||
        !to ||
        !room.members.includes(socket.id) ||
        !room.members.includes(to)
      ) {
        return;
      }

      io.to(to).emit("screen-signal", {
        from: socket.id,
        description,
        candidate,
      });
    });

    // Leave Room
    socket.on("leave-room", ({ roomId }) => {
      const room = rooms[roomId];
      if (!room) return;

      socket.leave(roomId);
      handleMemberDeparture(
        io,
        roomId,
        room,
        socket.id,
        "Host left the room. Room closed."
      );
    });

    // Disconnect
    socket.on("disconnect", () => {
      Object.keys(rooms).forEach((roomId) => {
        const room = rooms[roomId];
        if (
          !room.members.includes(socket.id) &&
          !room.pendingRequests?.[socket.id]
        ) {
          return;
        }

        handleMemberDeparture(
          io,
          roomId,
          room,
          socket.id,
          "Admin disconnected. Room closed."
        );
      });
    });
  });
};

export default setupWatchRoomSocket;