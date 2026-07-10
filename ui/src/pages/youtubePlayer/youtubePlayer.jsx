import { useEffect, useRef } from "react";
import YouTube from "react-youtube";

function getYouTubeVideoId(url) {
    try {
        const parsedUrl = new URL(url);

        if (parsedUrl.hostname.includes("youtu.be")) {
            return parsedUrl.pathname.slice(1);
        }

        return parsedUrl.searchParams.get("v");
    } catch {
        return "";
    }
}

function YouTubePlayer({ youtubeUrl, isAdmin, roomId, socket }) {
    const playerRef = useRef(null);
    const isSyncingRef = useRef(false);

    const videoId = getYouTubeVideoId(youtubeUrl);

    useEffect(() => {
        const handleSyncPlay = ({ currentTime }) => {
            const player = playerRef.current;
            if (!player) return;

            isSyncingRef.current = true;
            player.seekTo(currentTime, true);
            player.playVideo();

            setTimeout(() => {
                isSyncingRef.current = false;
            }, 300);
        };

        const handleSyncPause = ({ currentTime }) => {
            const player = playerRef.current;
            if (!player) return;

            isSyncingRef.current = true;
            player.seekTo(currentTime, true);
            player.pauseVideo();

            setTimeout(() => {
                isSyncingRef.current = false;
            }, 300);
        };

        const handleSyncSeek = ({ currentTime }) => {
            const player = playerRef.current;
            if (!player) return;

            isSyncingRef.current = true;
            player.seekTo(currentTime, true);

            setTimeout(() => {
                isSyncingRef.current = false;
            }, 300);
        };

        socket.on("sync-play", handleSyncPlay);
        socket.on("sync-pause", handleSyncPause);
        socket.on("sync-seek", handleSyncSeek);

        return () => {
            socket.off("sync-play", handleSyncPlay);
            socket.off("sync-pause", handleSyncPause);
            socket.off("sync-seek", handleSyncSeek);
        };
    }, [socket]);

    const handleReady = (event) => {
        playerRef.current = event.target;
    };

    const handleStateChange = (event) => {
        if (!isAdmin || isSyncingRef.current) return;

        const player = event.target;
        const currentTime = player.getCurrentTime();

        // 1 = playing
        if (event.data === 1) {
            socket.emit("admin-play", {
                roomId,
                currentTime,
            });
        }

        // 2 = paused
        if (event.data === 2) {
            socket.emit("admin-pause", {
                roomId,
                currentTime,
            });
        }
    };

    if (!videoId) {
        return <p className="text-red-400">Invalid YouTube link</p>;
    }

    return (
        <YouTube
            videoId={videoId}
            onReady={handleReady}
            onStateChange={handleStateChange}
            opts={{
                width: "100%",
                height: "500",
                playerVars: {
                    autoplay: 0,
                    controls: isAdmin ? 1 : 0,
                    rel: 0,
                },
            }}
            className="overflow-hidden rounded-2xl"
        />
    );
}

export default YouTubePlayer;