import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Loader2, Users } from "lucide-react";
import Navbar from "../../components/Navbar";
import socket from "../../api/socket";

function JoinRoom() {
  const [roomId, setRoomId] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleJoinRoom = (event) => {
    event.preventDefault();
    if (joining) return;

    const finalRoomId = roomId.trim();

    if (!finalRoomId) {
      setError("Please enter a room code");
      return;
    }

    setError("");
    setJoining(true);

    const handleRoomState = ({ roomId: joinedRoomId }) => {
      socket.off("room-error", handleRoomError);
      setJoining(false);
      navigate(`/room/${joinedRoomId}`);
    };

    const handleRoomError = ({ message }) => {
      socket.off("room-state", handleRoomState);
      setJoining(false);
      setError(message);
    };

    socket.once("room-state", handleRoomState);
    socket.once("room-error", handleRoomError);

    socket.emit("join-room", {
      roomId: finalRoomId,
    });
  };

  return (
    <main className="min-h-screen bg-black text-white">
      <Navbar
        rightContent={
          <button
            type="button"
            onClick={() => navigate("/create-room")}
            className="cursor-pointer rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold transition hover:bg-red-500 sm:px-5 sm:text-sm"
          >
            Create Room
          </button>
        }
      />

      <section className="mx-auto max-w-md px-4 py-10 sm:px-6 sm:py-16">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mb-5 inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-400 transition hover:text-white sm:mb-6"
        >
          <ArrowLeft size={16} />
          Back to Home
        </button>

        <form
          onSubmit={handleJoinRoom}
          className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:rounded-3xl sm:p-8"
        >
          <div className="mb-5 inline-flex rounded-xl bg-red-600 p-3">
            <Users size={22} />
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Join <span className="text-red-500">Room</span>
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Enter the room code shared by the host to watch together.
          </p>

          <label
            htmlFor="join-room-code"
            className="mt-6 block text-sm font-medium text-zinc-300"
          >
            Room Code
          </label>

          <input
            id="join-room-code"
            value={roomId}
            onChange={(event) => {
              setRoomId(event.target.value);
              if (error) setError("");
            }}
            placeholder="Example: movie-night"
            className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white placeholder-zinc-500 outline-none transition focus:border-red-500"
          />

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={joining}
            className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3.5 text-base font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {joining ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Joining...
              </>
            ) : (
              <>
                Join Room
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>
      </section>
    </main>
  );
}

export default JoinRoom;
