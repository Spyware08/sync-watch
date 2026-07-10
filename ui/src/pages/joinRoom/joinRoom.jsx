import { useState } from "react";
import { useNavigate } from "react-router-dom";
import socket from "../../api/socket";

function JoinRoom() {
  const [roomId, setRoomId] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleJoinRoom = () => {
    const finalRoomId = roomId.trim();

    if (!finalRoomId) {
      setError("Please enter a room code");
      return;
    }

    socket.emit("join-room", {
      roomId: finalRoomId,
    });

    socket.once("room-state", ({ roomId: joinedRoomId }) => {
      navigate(`/room/${joinedRoomId}`);
    });

    socket.once("room-error", ({ message }) => {
      setError(message);
    });
  };

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <h1 className="text-2xl font-bold">Join Rooms</h1>

        <input
          value={roomId}
          onChange={(event) => setRoomId(event.target.value)}
          placeholder="Enter room code"
          className="mt-6 w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 outline-none focus:border-blue-500"
        />

        {error && (
          <p className="mt-3 text-sm text-red-400">{error}</p>
        )}

        <button
          onClick={handleJoinRoom}
          className="mt-5 w-full rounded-lg bg-emerald-600 px-4 py-3 font-semibold hover:bg-emerald-500"
        >
          Join Room
        </button>
      </div>
    </main>
  );
}

export default JoinRoom;