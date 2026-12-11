import { Check, UserPlus, X } from "lucide-react";

/**
 * Host notification banner displaying pending room join requests with Allow/Decline actions.
 */
function JoinRequestsBanner({ requests, onRespond }) {
  if (!Array.isArray(requests) || requests.length === 0) return null;

  return (
    <div className="mt-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 shadow-lg">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
        <UserPlus size={15} />
        Join {requests.length === 1 ? "Request" : "Requests"} ({requests.length})
      </div>

      <div className="mt-3 space-y-2.5">
        {requests.map((request) => (
          <div
            key={request.socketId}
            className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-950/90 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {request.name || "Guest"}
                <span className="ml-1.5 font-normal text-zinc-400">
                  wants to join this room
                </span>
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onRespond(request.socketId, true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
              >
                <Check size={14} />
                Allow
              </button>

              <button
                type="button"
                onClick={() => onRespond(request.socketId, false)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-red-500 hover:bg-red-600/20 hover:text-red-300"
              >
                <X size={14} />
                Decline
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default JoinRequestsBanner;
