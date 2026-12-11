import { Clock, Loader2, X } from "lucide-react";

/**
 * Waiting room card shown to guests until the host grants entry.
 */
function WaitingApprovalCard({ roomId, onCancel }) {
  return (
    <div className="mx-auto mt-6 max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-center shadow-2xl sm:mt-10 sm:rounded-3xl sm:p-8">
      <div className="mx-auto mb-4 inline-flex rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-400">
        <Clock size={30} />
      </div>

      <h1 className="text-2xl font-bold text-white">
        Waiting for Host Approval
      </h1>

      <p className="mt-2 text-sm text-zinc-400">
        Your request to join <span className="font-semibold text-white">{roomId}</span>{" "}
        has been sent. You will enter automatically once the host lets you in.
      </p>

      <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-300">
        <Loader2 size={14} className="animate-spin text-red-500" />
        Asking host to grant access...
      </div>

      <div className="mt-6">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-zinc-200 transition hover:border-red-500 hover:bg-zinc-800"
        >
          <X size={16} />
          Cancel Request
        </button>
      </div>
    </div>
  );
}

export default WaitingApprovalCard;
