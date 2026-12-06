const rooms = {};

const getRoomList = () =>
  Object.keys(rooms).map((roomId) => ({
    roomId,
    videoUrl: rooms[roomId].videoUrl,
    videoType: rooms[roomId].videoType,
    memberCount: rooms[roomId].members.length,
    isPlaying: rooms[roomId].isPlaying,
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

const removeVoiceMember = (io, roomId, room, socketId) => {
  if (!room?.voiceMembers?.[socketId]) return;
  delete room.voiceMembers[socketId];
  io.to(roomId).emit("voice-user-left", { socketId });
};

const setupWatchRoomSocket = (io) => {
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // Send all available rooms
    socket.on("get-rooms", () => {
      socket.emit("room-list", getRoomList());
    });

    // Create Room
    socket.on(
      "create-room",
      ({ roomId, videoUrl = "", videoType = "cloudinary" }) => {
        if (rooms[roomId]) {
          return socket.emit("room-error", {
            message: "Room already exists",
          });
        }

        rooms[roomId] = {
          adminSocketId: socket.id,
          videoUrl,
          videoType,
          currentTime: 0,
          isPlaying: false,
          memberControl: false,
          members: [socket.id],
          voiceMembers: {},
        };

        socket.join(roomId);

        emitRoomList(io);

        socket.emit("room-created", {
          roomId,
          room: rooms[roomId],
        });
      }
    );

    // Join Room
    socket.on("join-room", ({ roomId }) => {
      const room = rooms[roomId];

      if (!room) {
        return socket.emit("room-error", {
          message: "Room not found",
        });
      }

      if (!room.members.includes(socket.id) && room.members.length >= 4) {
        return socket.emit("room-error", {
          message: "Room is full. Maximum 4 users allowed.",
        });
      }

      if (!room.members.includes(socket.id)) {
        room.members.push(socket.id);
      }

      socket.join(roomId);

      socket.emit("room-state", {
        roomId,
        selfSocketId: socket.id,
        videoUrl: room.videoUrl,
        videoType: room.videoType,
        currentTime: room.currentTime,
        isPlaying: room.isPlaying,
        isAdmin: room.adminSocketId === socket.id,
        memberCount: room.members.length,
        memberControl: room.memberControl,
        voiceMembers: getVoiceMembersList(room),
      });

      io.to(roomId).emit("member-count", {
        count: room.members.length,
      });

      emitRoomList(io);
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

    // Leave Room
    socket.on("leave-room", ({ roomId }) => {
      const room = rooms[roomId];

      if (!room) return;

      removeVoiceMember(io, roomId, room, socket.id);

      room.members = room.members.filter((id) => id !== socket.id);

      socket.leave(roomId);

      if (room.adminSocketId === socket.id) {
        io.to(roomId).emit("room-closed", {
          message: "Host left the room. Room closed.",
        });

        delete rooms[roomId];

        emitRoomList(io);

        return;
      }

      io.to(roomId).emit("member-count", {
        count: room.members.length,
      });

      emitRoomList(io);
    });

    // Disconnect
    socket.on("disconnect", () => {
      Object.keys(rooms).forEach((roomId) => {
        const room = rooms[roomId];

        if (!room.members.includes(socket.id)) return;

        removeVoiceMember(io, roomId, room, socket.id);

        room.members = room.members.filter((id) => id !== socket.id);

        if (room.adminSocketId === socket.id) {
          io.to(roomId).emit("room-closed", {
            message: "Admin disconnected. Room closed.",
          });

          delete rooms[roomId];

          emitRoomList(io);

          return;
        }

        io.to(roomId).emit("member-count", {
          count: room.members.length,
        });

        emitRoomList(io);
      });
    });
  });
};

export default setupWatchRoomSocket;