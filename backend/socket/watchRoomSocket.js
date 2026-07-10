const rooms = {};

const setupWatchRoomSocket = (io) => {
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("create-room", ({ roomId, videoUrl = "", videoType = "cloudinary" }) => {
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
        members: [socket.id],
      };

      socket.join(roomId);

      socket.emit("room-created", {
        roomId,
        room: rooms[roomId],
      });
    });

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
        videoUrl: room.videoUrl,
        videoType: room.videoType,
        currentTime: room.currentTime,
        isPlaying: room.isPlaying,
        isAdmin: room.adminSocketId === socket.id,
        memberCount: room.members.length,
      });
      // socket.emit("room-state", {
      //   roomId,
      //   videoUrl: room.videoUrl,
      //   currentTime: room.currentTime,
      //   isPlaying: room.isPlaying,
      //   isAdmin: room.adminSocketId === socket.id,
      //   memberCount: room.members.length,
      // });

      io.to(roomId).emit("member-count", {
        count: room.members.length,
      });
    });

    socket.on("admin-play", ({ roomId, currentTime }) => {
      const room = rooms[roomId];

      if (!room || room.adminSocketId !== socket.id) return;

      room.currentTime = currentTime;
      room.isPlaying = true;

      io.to(roomId).emit("sync-play", { currentTime });
    });

    socket.on("admin-pause", ({ roomId, currentTime }) => {
      const room = rooms[roomId];

      if (!room || room.adminSocketId !== socket.id) return;

      room.currentTime = currentTime;
      room.isPlaying = false;

      io.to(roomId).emit("sync-pause", { currentTime });
    });

    socket.on("admin-seek", ({ roomId, currentTime }) => {
      const room = rooms[roomId];

      if (!room || room.adminSocketId !== socket.id) return;

      room.currentTime = currentTime;

      io.to(roomId).emit("sync-seek", { currentTime });
    });

    socket.on("admin-time-update", ({ roomId, currentTime }) => {
      const room = rooms[roomId];

      if (!room || room.adminSocketId !== socket.id) return;

      room.currentTime = currentTime;

      socket.to(roomId).emit("sync-time-update", { currentTime });
    });

    socket.on("leave-room", ({ roomId }) => {
      const room = rooms[roomId];
      if (!room) return;

      room.members = room.members.filter((id) => id !== socket.id);
      socket.leave(roomId);

      io.to(roomId).emit("member-count", {
        count: room.members.length,
      });
    });




    socket.on("disconnect", () => {
      Object.keys(rooms).forEach((roomId) => {
        const room = rooms[roomId];

        if (!room.members.includes(socket.id)) return;

        room.members = room.members.filter((id) => id !== socket.id);

        if (room.adminSocketId === socket.id) {
          io.to(roomId).emit("room-closed", {
            message: "Admin disconnected. Room closed.",
          });

          delete rooms[roomId];
          return;
        }

        io.to(roomId).emit("member-count", {
          count: room.members.length,
        });
      });
    });

  });
};

export default setupWatchRoomSocket;