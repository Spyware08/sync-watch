import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import YouTube from "react-youtube";
import socket from "../../api/socket";

function WatchRoom() {
  const { roomId } = useParams();

  // For Cloudinary: HTML video element
  // For YouTube: YouTube player instance
  const playerRef = useRef(null);

  const [videoUrl, setVideoUrl] = useState("");
  const [videoType, setVideoType] = useState("cloudinary");
  const [isAdmin, setIsAdmin] = useState(false);
  const [memberCount, setMemberCount] = useState(1);

  const [roomVideoState, setRoomVideoState] = useState({
    currentTime: 0,
    isPlaying: false,
  });

  // Stops socket events from sending events back again
  const isSyncingRef = useRef(false);

  const getYouTubeVideoId = (url) => {
    try {
      const parsedUrl = new URL(url);

      if (parsedUrl.hostname.includes("youtu.be")) {
        return parsedUrl.pathname.replace("/", "");
      }

      if (parsedUrl.hostname.includes("youtube.com")) {
        return parsedUrl.searchParams.get("v");
      }

      return "";
    } catch {
      return "";
    }
  };

  const getCurrentTime = () => {
    const player = playerRef.current;

    if (!player) return 0;

    if (videoType === "youtube") {
      return player.getCurrentTime();
    }

    return player.currentTime;
  };

  const setCurrentTime = (currentTime) => {
    const player = playerRef.current;

    if (!player) return;

    if (videoType === "youtube") {
      player.seekTo(currentTime, true);
      return;
    }

    player.currentTime = currentTime;
  };

  const playVideo = async () => {
    const player = playerRef.current;

    if (!player) return;

    if (videoType === "youtube") {
      player.playVideo();
      return;
    }

    try {
      await player.play();
    } catch (error) {
      console.log("Video play blocked:", error.message);
    }
  };

  const pauseVideo = () => {
    const player = playerRef.current;

    if (!player) return;

    if (videoType === "youtube") {
      player.pauseVideo();
      return;
    }

    player.pause();
  };

  useEffect(() => {
    socket.emit("join-room", { roomId });

    const handleRoomState = (room) => {
      setVideoUrl(room.videoUrl);
      setVideoType(room.videoType || "cloudinary");
      setIsAdmin(room.isAdmin);
      setMemberCount(room.memberCount || 1);

      setRoomVideoState({
        currentTime: room.currentTime || 0,
        isPlaying: room.isPlaying || false,
      });
    };

    const handleSyncPlay = async ({ currentTime }) => {
      isSyncingRef.current = true;

      setCurrentTime(currentTime);
      await playVideo();

      setTimeout(() => {
        isSyncingRef.current = false;
      }, 500);
    };

    const handleSyncPause = ({ currentTime }) => {
      isSyncingRef.current = true;

      setCurrentTime(currentTime);
      pauseVideo();

      setTimeout(() => {
        isSyncingRef.current = false;
      }, 500);
    };

    const handleSyncSeek = ({ currentTime }) => {
      isSyncingRef.current = true;

      setCurrentTime(currentTime);

      setTimeout(() => {
        isSyncingRef.current = false;
      }, 500);
    };

    const handleSyncTimeUpdate = ({ currentTime }) => {
      const player = playerRef.current;

      if (!player) return;

      const localTime = getCurrentTime();

      if (Math.abs(localTime - currentTime) > 1.5) {
        setCurrentTime(currentTime);
      }
    };

    const handleMemberCount = ({ count }) => {
      setMemberCount(count);
    };

    const handleRoomClosed = ({ message }) => {
      alert(message);
    };

    socket.on("room-state", handleRoomState);
    socket.on("sync-play", handleSyncPlay);
    socket.on("sync-pause", handleSyncPause);
    socket.on("sync-seek", handleSyncSeek);
    socket.on("sync-time-update", handleSyncTimeUpdate);
    socket.on("member-count", handleMemberCount);
    socket.on("room-closed", handleRoomClosed);

    return () => {
      socket.off("room-state", handleRoomState);
      socket.off("sync-play", handleSyncPlay);
      socket.off("sync-pause", handleSyncPause);
      socket.off("sync-seek", handleSyncSeek);
      socket.off("sync-time-update", handleSyncTimeUpdate);
      socket.off("member-count", handleMemberCount);
      socket.off("room-closed", handleRoomClosed);
    };
  }, [roomId, videoType]);

  useEffect(() => {
    if (!isAdmin) return;

    const timer = setInterval(() => {
      const player = playerRef.current;

      if (!player) return;

      socket.emit("admin-time-update", {
        roomId,
        currentTime: getCurrentTime(),
      });
    }, 3000);

    return () => clearInterval(timer);
  }, [roomId, isAdmin, videoType]);

  const handleCloudinaryLoadedMetadata = async () => {
    setCurrentTime(roomVideoState.currentTime);

    if (roomVideoState.isPlaying) {
      await playVideo();
    }
  };

  const handleYouTubeReady = async (event) => {
    playerRef.current = event.target;

    setCurrentTime(roomVideoState.currentTime);

    if (roomVideoState.isPlaying) {
      await playVideo();
    }
  };

  const handleAdminPlay = () => {
    if (!isAdmin || isSyncingRef.current) return;

    socket.emit("admin-play", {
      roomId,
      currentTime: getCurrentTime(),
    });
  };

  const handleAdminPause = () => {
    if (!isAdmin || isSyncingRef.current) return;

    socket.emit("admin-pause", {
      roomId,
      currentTime: getCurrentTime(),
    });
  };

  const handleAdminSeek = () => {
    if (!isAdmin || isSyncingRef.current) return;

    socket.emit("admin-seek", {
      roomId,
      currentTime: getCurrentTime(),
    });
  };

  const handleYouTubeStateChange = (event) => {
    if (!isAdmin || isSyncingRef.current) return;

    const currentTime = event.target.getCurrentTime();

    // YouTube state 1 = playing
    if (event.data === 1) {
      socket.emit("admin-play", {
        roomId,
        currentTime,
      });
    }

    // YouTube state 2 = paused
    if (event.data === 2) {
      socket.emit("admin-pause", {
        roomId,
        currentTime,
      });
    }
  };

  const youtubeVideoId = getYouTubeVideoId(videoUrl);


  console.log("youtubeVideoId", youtubeVideoId);

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Watch Room: {roomId}</h1>

            <p className="mt-1 text-sm text-slate-400">
              Members: {memberCount}/4
            </p>
          </div>

          <span className="rounded-full bg-slate-800 px-3 py-1 text-sm">
            {isAdmin ? "Admin" : "Member"}
          </span>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl bg-black">
          {!videoUrl ? (
            <div className="flex aspect-video items-center justify-center text-slate-400">
              Loading video...
            </div>
          ) : videoType === "youtube" ? (
            youtubeVideoId ? (
              <YouTube
                videoId={youtubeVideoId}
                onReady={handleYouTubeReady}
                onStateChange={handleYouTubeStateChange}
                opts={{
                  width: "100%",
                  height: "500",
                  playerVars: {
                    autoplay: 0,
                    controls: isAdmin ? 1 : 0,
                    rel: 0,
                  },
                }}
                className="aspect-video w-full"
              />
            ) : (
              <div className="flex aspect-video items-center justify-center text-red-400">
                Invalid YouTube link
              </div>
            )
          ) : (
            <video
              ref={playerRef}
              src={videoUrl}
              controls={isAdmin}
              muted
              preload="auto"
              onLoadedMetadata={handleCloudinaryLoadedMetadata}
              onPlay={handleAdminPlay}
              onPause={handleAdminPause}
              onSeeked={handleAdminSeek}
              onError={(event) => {
                console.log("Cloudinary video error:", event.currentTarget.error);
              }}
              className="aspect-video w-full"
            />
          )}
        </div>

        {!isAdmin && (
          <p className="mt-3 text-sm text-yellow-300">
            If the video does not start automatically, tap the video once on this device. Browser autoplay rules can block playback until the user interacts with the page.
          </p>
        )}
      </div>
    </main>
  );
}

export default WatchRoom;