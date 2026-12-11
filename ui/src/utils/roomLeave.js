const pendingLeaveTimers = new Map();

/**
 * Cancels a pending delayed leave-room emit (used to survive React StrictMode remounts).
 */
export function cancelScheduledLeaveRoom(roomId) {
  const timer = pendingLeaveTimers.get(roomId);
  if (timer) {
    clearTimeout(timer);
    pendingLeaveTimers.delete(roomId);
  }
}

/**
 * Schedules a leave-room emit after a brief delay so StrictMode unmount/remount
 * does not immediately close a newly created room.
 */
export function scheduleLeaveRoom(socket, roomId, delayMs = 100) {
  cancelScheduledLeaveRoom(roomId);
  const timer = setTimeout(() => {
    pendingLeaveTimers.delete(roomId);
    socket.emit("leave-room", { roomId });
  }, delayMs);
  pendingLeaveTimers.set(roomId, timer);
}
