import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Loader2, Users } from "lucide-react";
import Navbar from "../../components/Navbar";
import socket from "../../api/socket";

function JoinRoom() {
  const [roomId, setRoomId] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  const [rooms, setRooms] = useState([]);

  const navigate = useNavigate();

<<<<<<< HEAD
  const handleJoinRoom = (event) => {
    event.preventDefault();
    if (joining) return;

    const finalRoomId = roomId.trim();
=======
  useEffect(() => {
    socket.emit("get-rooms");

    const handleRoomList = (roomList) => {
      setRooms(roomList);
    };

    const handleRoomState = ({ roomId }) => {
      navigate(`/room/${roomId}`);
    };

    const handleRoomError = ({ message }) => {
      setError(message);
    };

    socket.on("room-list", handleRoomList);
    socket.on("room-state", handleRoomState);
    socket.on("room-error", handleRoomError);

    return () => {
      socket.off("room-list", handleRoomList);
      socket.off("room-state", handleRoomState);
      socket.off("room-error", handleRoomError);
    };
  }, [navigate]);

  const handleJoinRoom = (id = roomId) => {
    const finalRoomId = id.trim();
>>>>>>> f703ce6279be561f906719b0651cdc51997588a4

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
<<<<<<< HEAD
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
=======
      <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-between gap-16 px-8">

        {/* Left Side */}

        <div className="hidden flex-1 lg:block">

          <span className="rounded-full border border-red-700 bg-red-950/40 px-5 py-2 text-sm text-red-400">
            🍿 Join your friends instantly
          </span>

          <h1 className="mt-8 text-6xl font-black leading-tight">
            Every Great
            <br />
            <span className="text-red-500">
              Movie Night
            </span>
            <br />
            Begins With
            <br />
            One Click.
          </h1>

          <p className="mt-8 max-w-xl text-xl leading-9 text-slate-400">
            Join any active room or enter a room code below.
          </p>

          <div className="mt-12 rounded-2xl border border-slate-800 bg-[#101014] p-6">

            <p className="text-lg italic leading-8 text-slate-300">
              "Distance means nothing when everyone presses play together."
            </p>

            <p className="mt-5 text-sm text-red-400">
              — SyncWatch
            </p>

          </div>

        </div>

        {/* Right Side */}

        <div className="w-full max-w-lg">

          <div className="overflow-hidden rounded-3xl border border-slate-800 bg-[#0f0f12] shadow-2xl">

            {/* Header */}

            <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">

              <div className="flex items-center gap-3">
                <span className="h-3 w-3 rounded-full bg-red-500"></span>
                <span className="h-3 w-3 rounded-full bg-yellow-500"></span>
                <span className="h-3 w-3 rounded-full bg-green-500"></span>

                <span className="ml-4 text-slate-300">
                  Join Watch Room
                </span>
              </div>

              <span className="rounded-full bg-red-600 px-3 py-1 text-xs font-semibold">
                LIVE
              </span>

            </div>

            {/* Body */}

            <div className="p-8">

              {/* Active Rooms */}

              {rooms.length > 0 ? (
                <>
                  <h3 className="mb-5 text-center text-xl font-bold">
                    Active Rooms
                  </h3>

                  <div className="mb-8 max-h-72 space-y-4 overflow-y-auto">

                    {rooms.map((room) => (
                      <div
                        key={room.roomId}
                        className="rounded-xl border border-slate-700 bg-black p-4"
                      >

                        <div className="flex items-center justify-between">

                          <div>

                            <p className="font-semibold">
                              🎬 {room.roomId}
                            </p>

                            <p className="mt-1 text-sm text-slate-400">
                              👥 {room.memberCount}/4 Members
                            </p>

                            <p
                              className={`mt-1 text-sm ${room.isPlaying
                                ? "text-green-400"
                                : "text-yellow-400"
                                }`}
                            >
                              {room.isPlaying
                                ? "🟢 Watching"
                                : "🟡 Waiting"}
                            </p>

                          </div>

                          <button
                            disabled={room.isFull}
                            onClick={() => handleJoinRoom(room.roomId)}
                            className={`rounded-lg px-5 py-2 font-semibold transition ${room.isFull
                              ? "cursor-not-allowed bg-slate-700 text-slate-400"
                              : "bg-red-600 hover:bg-red-500"
                              }`}
                          >
                            {room.isFull ? "Full" : "Join"}
                          </button>

                        </div>

                      </div>
                    ))}

                  </div>
                </>
              ) :
                <div className="mb-8 flex  justify-center items-center">



                  <span className="mx-4 text-md text-slate-500">
                    No Room Right now.
                  </span>


                </div>
              }



              <div className="mb-8 flex items-center">

                <div className="h-px flex-1 bg-slate-700"></div>

                <span className="mx-4 text-sm text-slate-500">
                  OR
                </span>

                <div className="h-px flex-1 bg-slate-700"></div>

              </div>

              {/* Manual Join */}

              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-600 text-4xl shadow-lg shadow-red-600/40">
                🎬
              </div>

              <h2 className="text-center text-3xl font-bold">
                Join With Code
              </h2>

              <p className="mt-3 text-center text-slate-400">
                Enter a room code shared by your friend.
              </p>

              <input
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="Enter Room Code"
                className="mt-8 w-full rounded-xl border border-slate-700 bg-black px-5 py-4 text-lg tracking-widest  outline-none transition focus:border-red-500"
              />

              {error && (
                <p className="mt-4 text-center text-red-400">
                  {error}
                </p>
              )}

              <button
                onClick={() => handleJoinRoom()}
                className="mt-8 w-full rounded-xl bg-red-600 py-4 text-lg font-bold transition hover:bg-red-500"
              >
                🎥 Join Room →
              </button>

              <p className="mt-6 text-center text-sm text-slate-500">
                Waiting for your friends has never been this stylish.
              </p>

            </div>

          </div>

        </div>

      </div>
>>>>>>> f703ce6279be561f906719b0651cdc51997588a4
    </main>
  );
}

export default JoinRoom;
