import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Film,
  Loader2,
  Mic,
  Monitor,
  MonitorUp,
  ShieldCheck,
  ShieldOff,
  Users,
  Volume2,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import socket from "../../api/socket";
import { useToast } from "../../context/toastState";

function CreateScreenShare() {
  const [roomId, setRoomId] = useState("");
  const [allowMemberShare, setAllowMemberShare] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const toast = useToast();

  const handleCreateScreenShare = (event) => {
    event.preventDefault();
    if (creating) return;

    const finalRoomId = roomId.trim();
    if (!finalRoomId) {
      setError("Enter a room name");
      return;
    }

    setError("");
    setCreating(true);

    const handleCreated = ({ roomId: createdRoomId }) => {
      socket.off("room-error", handleRoomError);
      setCreating(false);
      toast.success(
        "Room created",
        `Screen share room "${createdRoomId}" is ready.`
      );
      navigate(`/screen-share/${createdRoomId}`);
    };

    const handleRoomError = ({ message }) => {
      socket.off("room-created", handleCreated);
      setCreating(false);
      setError(message || "Could not create screen share room");
    };

    socket.once("room-created", handleCreated);
    socket.once("room-error", handleRoomError);

    socket.emit("create-room", {
      roomId: finalRoomId,
      roomType: "screenshare",
      videoType: "screenshare",
      videoUrl: "",
      memberControl: allowMemberShare,
    });
  };

  return (
    <main className="min-h-screen bg-black text-white">
      <Navbar
        rightContent={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/create-watch-room")}
              className="hidden cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-red-500 hover:bg-zinc-900 sm:inline-flex sm:text-sm"
            >
              <Film size={15} />
              Watch Room
            </button>
            <button
              type="button"
              onClick={() => navigate("/join-room")}
              className="hidden cursor-pointer rounded-xl border border-zinc-700 px-3.5 py-2 text-xs font-medium transition hover:border-red-500 hover:bg-zinc-900 sm:inline-flex sm:px-5 sm:text-sm"
            >
              Join Room
            </button>
          </div>
        }
      />

      <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mb-5 inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-400 transition hover:text-white sm:mb-6"
        >
          <ArrowLeft size={16} />
          Back to Home
        </button>

        <form
          onSubmit={handleCreateScreenShare}
          className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:rounded-3xl sm:p-8"
        >
          <div className="flex items-start justify-between gap-4 border-b border-zinc-800 pb-5 sm:pb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-400">
                <Monitor size={13} />
                Live Screen Share
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                Create Screen Share <span className="text-red-500">Room</span>
              </h1>
              <p className="mt-2 text-sm text-zinc-400">
                Stream your browser tab, window, or entire screen live with
                audio and voice chat.
              </p>
            </div>
          </div>

          <div className="mt-6">
            <label
              htmlFor="screenshare-room-name"
              className="block text-sm font-medium text-zinc-300"
            >
              Room Name
            </label>

            <input
              id="screenshare-room-name"
              value={roomId}
              onChange={(event) => {
                setRoomId(event.target.value);
                if (error) setError("");
              }}
              placeholder="Example: live-demo"
              className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white placeholder-zinc-500 outline-none transition focus:border-red-500"
            />
          </div>

          {/* Host Share Permissions */}
          <div className="mt-6">
            <p className="text-sm font-medium text-zinc-300">
              Who Can Share Screen?
            </p>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setAllowMemberShare(false)}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                  !allowMemberShare
                    ? "border-red-500 bg-red-600/15 text-white"
                    : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
                }`}
              >
                <ShieldOff
                  size={18}
                  className={!allowMemberShare ? "text-red-400" : "text-zinc-400"}
                />
                <div>
                  <p className="font-semibold">Host Only</p>
                  <p className="text-xs text-zinc-400">
                    Only you can start screen sharing
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAllowMemberShare(true)}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                  allowMemberShare
                    ? "border-emerald-500/60 bg-emerald-500/15 text-white"
                    : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
                }`}
              >
                <ShieldCheck
                  size={18}
                  className={
                    allowMemberShare ? "text-emerald-400" : "text-zinc-400"
                  }
                />
                <div>
                  <p className="font-semibold">Allow Members</p>
                  <p className="text-xs text-zinc-400">
                    Any participant can share their screen
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Capabilities Info */}
          <div className="mt-6 border-t border-zinc-800 pt-6">
            <div className="grid gap-3 text-xs text-zinc-300 sm:grid-cols-3">
              <div className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-3">
                <Volume2 size={16} className="shrink-0 text-red-400" />
                <span>Tab &amp; system audio supported</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-3">
                <Mic size={16} className="shrink-0 text-red-400" />
                <span>Live WebRTC voice chat</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-3">
                <Users size={16} className="shrink-0 text-red-400" />
                <span>Up to 4 participants</span>
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={creating}
            className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3.5 text-base font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Creating Screen Share Room...
              </>
            ) : (
              <>
                <MonitorUp size={18} />
                Create Screen Share Room
              </>
            )}
          </button>
        </form>
      </section>
    </main>
  );
}

export default CreateScreenShare;
