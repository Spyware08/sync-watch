import { useCallback, useEffect, useRef } from "react";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react";

function RemoteAudio({
  stream,
  muted,
  unlockVersion,
  onPlaybackBlocked,
  onPlaybackSucceeded,
}) {
  const audioRef = useRef(null);

  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    audioEl.muted = Boolean(muted);
  }, [muted]);

  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl || !stream) return;

    audioEl.srcObject = stream;
    audioEl.muted = Boolean(muted);
    audioEl
      .play()
      .then(() => {
        onPlaybackSucceeded();
      })
      .catch(() => {
        onPlaybackBlocked();
      });

    return () => {
      audioEl.pause();
      audioEl.srcObject = null;
    };
  }, [stream, muted, unlockVersion, onPlaybackBlocked, onPlaybackSucceeded]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
}

/**
 * Shared voice chat bar displaying active voice participants and remote audio streams.
 */
function VoiceChatBar({
  isVoiceConnected,
  isMicMuted,
  isVoiceAudioMuted,
  hasMicStream,
  isAdmin,
  voicePeers,
  remoteStreams,
  speakingIds,
  voiceNotice,
  audioPlaybackBlocked,
  audioUnlockVersion,
  setAudioPlaybackBlocked,
  onToggleVoiceAudio,
}) {
  const handlePlaybackBlocked = useCallback(() => {
    setAudioPlaybackBlocked(true);
  }, [setAudioPlaybackBlocked]);

  const handlePlaybackSucceeded = useCallback(() => {
    setAudioPlaybackBlocked(false);
  }, [setAudioPlaybackBlocked]);

  const voiceParticipantCount = isVoiceConnected ? 1 + voicePeers.length : 0;

  return (
    <div className="mt-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              isVoiceConnected
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-zinc-700 bg-zinc-900 text-zinc-400"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isVoiceConnected ? "bg-emerald-400" : "bg-zinc-500"
              }`}
            />
            {isVoiceConnected
              ? `Voice Chat (${voiceParticipantCount} Active)`
              : "Connecting Voice..."}
          </span>

          {isVoiceConnected && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  speakingIds.self
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                    : "border-zinc-800 bg-zinc-900 text-zinc-300"
                }`}
              >
                {isMicMuted ? (
                  <MicOff size={12} className="text-red-400" />
                ) : (
                  <Mic size={12} className="text-emerald-400" />
                )}
                You{isAdmin ? " (Host)" : ""}
                {!hasMicStream && " • Listen"}
              </span>

              {voicePeers.map((peer, index) => {
                const isSpeaking = Boolean(speakingIds[peer.socketId]);
                return (
                  <span
                    key={peer.socketId}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      isSpeaking
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                        : "border-zinc-800 bg-zinc-900 text-zinc-300"
                    }`}
                  >
                    {peer.isMuted ? (
                      <MicOff size={12} className="text-red-400" />
                    ) : (
                      <Mic size={12} className="text-emerald-400" />
                    )}
                    {peer.isAdmin ? "Host" : `Member ${index + 1}`}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleVoiceAudio}
          aria-label={
            audioPlaybackBlocked
              ? "Enable voice audio"
              : isVoiceAudioMuted
                ? "Unmute voice audio"
                : "Mute voice audio"
          }
          title={
            audioPlaybackBlocked
              ? "Enable voice audio"
              : isVoiceAudioMuted
                ? "Unmute voice audio"
                : "Mute voice audio"
          }
          className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition ${
            audioPlaybackBlocked || isVoiceAudioMuted
              ? "border-red-500 bg-red-600/20 text-red-300 hover:bg-red-600/30"
              : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-red-500"
          }`}
        >
          {audioPlaybackBlocked || isVoiceAudioMuted ? (
            <VolumeX size={18} />
          ) : (
            <Volume2 size={18} />
          )}
        </button>
      </div>

      {Object.entries(remoteStreams).map(([peerId, stream]) => (
        <RemoteAudio
          key={peerId}
          stream={stream}
          muted={isVoiceAudioMuted}
          unlockVersion={audioUnlockVersion}
          onPlaybackBlocked={handlePlaybackBlocked}
          onPlaybackSucceeded={handlePlaybackSucceeded}
        />
      ))}

      {voiceNotice && (
        <p className="mt-2.5 text-xs text-amber-400">{voiceNotice}</p>
      )}
    </div>
  );
}

export default VoiceChatBar;
