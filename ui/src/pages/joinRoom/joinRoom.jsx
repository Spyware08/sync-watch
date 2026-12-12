import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CirclePlay,
  Film,
  Loader2,
  Monitor,
  Radio,
  Users,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import WaitingApprovalCard from "../../components/WaitingApprovalCard";
import socket from "../../api/socket";
import { useAuth } from "../../context/authState";

const GUEST_NAME_STORAGE_KEY = "syncwatch_guest_name";

function JoinRoom() {
  const [roomId, setRoomId] = useState("");
  const [guestName, setGuestName] = useState(() => {
    try {
      return sessionStorage.getItem(GUEST_NAME_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [roomFilter, setRoomFilter] = useState("all");
  const [joining, setJoining] = useState(false);
  const [joiningRoomId, setJoiningRoomId] = useState("");
  const [pendingRoomId, setPendingRoomId] = useState("");
  const [error, setError] = useState("");
  const [rooms, setRooms] = useState([]);

  const navigate = useNavigate();
  const { user } = useAuth();
  const cleanupListenersRef = useRef(null);
  const pendingRoomIdRef = useRef("");

  const resolvedGuestName = guestName ?? user?.name ?? "";

  useEffect(() => {
    const handleRoomList = (roomList) => {
      setRooms(Array.isArray(roomList) ? roomList : []);
    };

    socket.on("room-list", handleRoomList);
    socket.emit("get-rooms");

    return () => {
      socket.off("room-list", handleRoomList);
      if (cleanupListenersRef.current) {
        cleanupListenersRef.current();
      }
      if (pendingRoomIdRef.current) {
        socket.emit("cancel-join-request", {
          roomId: pendingRoomIdRef.current,
        });
        pendingRoomIdRef.current = "";
      }
    };
  }, []);

  const handleCancelPendingRequest = () => {
    const activePendingId = pendingRoomIdRef.current || pendingRoomId;
    if (cleanupListenersRef.current) {
      cleanupListenersRef.current();
    }
    if (activePendingId) {
      socket.emit("cancel-join-request", { roomId: activePendingId });
    }
    pendingRoomIdRef.current = "";
    setPendingRoomId("");
    setJoining(false);
    setJoiningRoomId("");
  };

  const joinRoomById = (targetRoomId) => {
    if (joining || pendingRoomId) return;

    const finalRoomId = targetRoomId.trim();
    const finalGuestName = resolvedGuestName.trim() || "Guest";

    if (!finalRoomId) {
      setError("Please enter a room code");
      return;
    }

    try {
      sessionStorage.setItem(GUEST_NAME_STORAGE_KEY, finalGuestName);
    } catch {
      // Ignore storage errors
    }

    if (cleanupListenersRef.current) {
      cleanupListenersRef.current();
    }

    setError("");
    setJoining(true);
    setJoiningRoomId(finalRoomId);

    const cleanup = () => {
      socket.off("room-state", handleRoomState);
      socket.off("join-request-pending", handlePending);
      socket.off("join-request-denied", handleDenied);
      socket.off("room-error", handleRoomError);
      socket.off("room-closed", handleRoomClosed);
      cleanupListenersRef.current = null;
    };

    const handleRoomState = ({
      roomId: joinedRoomId,
      roomType,
      videoType,
    }) => {
      cleanup();
      pendingRoomIdRef.current = "";
      setPendingRoomId("");
      setJoining(false);
      setJoiningRoomId("");
      const isScreenShareRoom =
        roomType === "screenshare" || videoType === "screenshare";
      navigate(
        isScreenShareRoom
          ? `/screen-share/${joinedRoomId}`
          : `/watch-room/${joinedRoomId}`
      );
    };

    const handlePending = ({ roomId: waitingRoomId }) => {
      setJoining(false);
      setJoiningRoomId("");
      pendingRoomIdRef.current = waitingRoomId;
      setPendingRoomId(waitingRoomId);
    };

    const handleDenied = ({ message }) => {
      cleanup();
      pendingRoomIdRef.current = "";
      setPendingRoomId("");
      setJoining(false);
      setJoiningRoomId("");
      setError(message || "The host declined your request to join.");
    };

    const handleRoomError = ({ message }) => {
      cleanup();
      pendingRoomIdRef.current = "";
      setPendingRoomId("");
      setJoining(false);
      setJoiningRoomId("");
      setError(message || "Could not join room");
    };

    const handleRoomClosed = ({ message }) => {
      cleanup();
      pendingRoomIdRef.current = "";
      setPendingRoomId("");
      setJoining(false);
      setJoiningRoomId("");
      setError(message || "Room was closed by the host.");
    };

    cleanupListenersRef.current = cleanup;
    socket.on("room-state", handleRoomState);
    socket.on("join-request-pending", handlePending);
    socket.on("join-request-denied", handleDenied);
    socket.on("room-error", handleRoomError);
    socket.on("room-closed", handleRoomClosed);

    socket.emit("join-room", {
      roomId: finalRoomId,
      name: finalGuestName,
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    joinRoomById(roomId);
  };

  const filteredRooms = rooms.filter((room) => {
    const isScreenShareRoom =
      room.roomType === "screenshare" || room.videoType === "screenshare";
    if (roomFilter === "screenshare") return isScreenShareRoom;
    if (roomFilter === "watch") return !isScreenShareRoom;
    return true;
  });

  return (
    <main className="min-h-screen bg-black text-white">
      <Navbar
        rightContent={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/create-screen-share")}
              className="hidden cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-red-500 hover:bg-zinc-900 sm:inline-flex sm:text-sm"
            >
              <Monitor size={15} />
              Screen Share
            </button>
            <button
              type="button"
              onClick={() => navigate("/create-watch-room")}
              className="cursor-pointer rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold transition hover:bg-red-500 sm:px-5 sm:text-sm"
            >
              Create Watch Room
            </button>
          </div>
        }
      />

      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mb-5 inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-400 transition hover:text-white sm:mb-6"
        >
          <ArrowLeft size={16} />
          Back to Home
        </button>

        {pendingRoomId ? (
          <WaitingApprovalCard
            roomId={pendingRoomId}
            onCancel={handleCancelPendingRequest}
          />
        ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Active Rooms */}
          <div className="flex flex-col rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:rounded-3xl sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex rounded-xl bg-red-600/15 p-3 text-red-500">
                <Radio size={22} />
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-300">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                {rooms.length} {rooms.length === 1 ? "Room" : "Rooms"} Live
              </span>
            </div>

            <h2 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">
              Active <span className="text-red-500">Rooms</span>
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Jump straight into an open Watch Party or Screen Share room.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { key: "all", label: "All" },
                { key: "watch", label: "Watch Rooms" },
                { key: "screenshare", label: "Screen Share" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setRoomFilter(tab.key)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    roomFilter === tab.key
                      ? "border-red-500 bg-red-600 text-white"
                      : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {filteredRooms.length > 0 ? (
              <div className="mt-5 max-h-80 space-y-3 overflow-y-auto pr-1">
                {filteredRooms.map((room) => {
                  const isJoiningThis = joining && joiningRoomId === room.roomId;
                  const isScreenShareRoom =
                    room.roomType === "screenshare" ||
                    room.videoType === "screenshare";
                  const isActiveLive = isScreenShareRoom
                    ? Boolean(room.isScreenSharing)
                    : Boolean(room.isPlaying);
                  const RoomIcon = isScreenShareRoom
                    ? Monitor
                    : room.videoType === "youtube"
                      ? CirclePlay
                      : Film;
                  const roomLabel = isScreenShareRoom
                    ? "Screen Share"
                    : room.videoType === "youtube"
                      ? "YouTube"
                      : "Cloudinary";

                  return (
                    <div
                      key={room.roomId}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 transition hover:border-zinc-700"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <RoomIcon
                            size={15}
                            className="shrink-0 text-red-500"
                          />
                          <p className="truncate font-semibold text-white">
                            {room.roomId}
                          </p>
                          <span className="shrink-0 rounded-full border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-300">
                            {roomLabel}
                          </span>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                          <span className="inline-flex items-center gap-1">
                            <Users size={13} />
                            {room.memberCount}/4 Members
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              isActiveLive
                                ? "text-emerald-400"
                                : "text-amber-400"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isActiveLive
                                  ? "bg-emerald-400"
                                  : "bg-amber-400"
                              }`}
                            />
                            {isScreenShareRoom
                              ? isActiveLive
                                ? "Sharing Live"
                                : "Waiting"
                              : isActiveLive
                                ? "Watching"
                                : "Waiting"}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={room.isFull || joining}
                        onClick={() => joinRoomById(room.roomId)}
                        className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                          room.isFull
                            ? "cursor-not-allowed border border-zinc-800 bg-zinc-800 text-zinc-500"
                            : "cursor-pointer bg-red-600 text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                        }`}
                      >
                        {isJoiningThis ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : room.isFull ? (
                          "Full"
                        ) : (
                          "Join"
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-4 py-10 text-center">
                <Users size={26} className="mb-3 text-zinc-600" />
                <p className="text-sm font-medium text-zinc-300">
                  No active rooms right now
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Enter a room code or create a new room to get started.
                </p>
              </div>
            )}
          </div>

          {/* Join With Code */}
          <form
            onSubmit={handleSubmit}
            className="flex flex-col rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:rounded-3xl sm:p-8"
          >
            <div className="mb-5 inline-flex w-fit rounded-xl bg-red-600 p-3">
              <Users size={22} />
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Join <span className="text-red-500">Room</span>
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Enter the room code shared by the host to watch together.
            </p>

            <label
              htmlFor="join-guest-name"
              className="mt-6 block text-sm font-medium text-zinc-300"
            >
              Your Name (shown to host)
            </label>

            <input
              id="join-guest-name"
              value={resolvedGuestName}
              maxLength={32}
              onChange={(event) => {
                setGuestName(event.target.value);
                if (error) setError("");
              }}
              placeholder="Example: Alex"
              className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white placeholder-zinc-500 outline-none transition focus:border-red-500"
            />

            <label
              htmlFor="join-room-code"
              className="mt-4 block text-sm font-medium text-zinc-300"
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
              {joining && joiningRoomId === roomId.trim() ? (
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
        </div>
        )}
      </section>
    </main>
  );
}

export default JoinRoom;
