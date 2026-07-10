import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import socket from "../../api/socket";
import { getVideosApi, uploadVideoApi } from "../../api/videoApi";

function CreateRoom() {
  const [roomId, setRoomId] = useState("");
  const [videoSource, setVideoSource] = useState("cloudinary");

  const [selectedFile, setSelectedFile] = useState(null);
  const [videos, setVideos] = useState([]);
  const [selectedVideo, setSelectedVideo] = useState(null);

  const [youtubeUrl, setYoutubeUrl] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const loadVideos = async () => {
    try {
      const response = await getVideosApi();
      setVideos(response.data.videos);
    } catch (error) {
      setError("Could not load Cloudinary videos");
    }
  };

  useEffect(() => {
    loadVideos();
  }, []);

  const handleUpload = async () => {
    if (!selectedFile) {
      setError("Select a video first");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const formData = new FormData();
      formData.append("video", selectedFile);

      const response = await uploadVideoApi(formData);

      setVideos((oldVideos) => [...oldVideos, response.data.video]);
      setSelectedVideo(response.data.video);
      setSelectedFile(null);
    } catch (error) {
      setError(error.response?.data?.message || "Upload failed");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRoom = () => {
    const finalRoomId = roomId.trim();

    if (!finalRoomId) {
      setError("Enter a room name");
      return;
    }

    if (videoSource === "cloudinary" && !selectedVideo) {
      setError("Select a Cloudinary video");
      return;
    }

    if (videoSource === "youtube" && !youtubeUrl.trim()) {
      setError("Paste a YouTube video link");
      return;
    }

    const videoUrl =
      videoSource === "cloudinary"
        ? selectedVideo.videoUrl
        : youtubeUrl.trim();

    socket.emit("create-room", {
      roomId: finalRoomId,
      videoUrl,
      videoType: videoSource,
    });

    socket.once("room-created", ({ roomId: createdRoomId }) => {
      navigate(`/room/${createdRoomId}`);
    });

    socket.once("room-error", ({ message }) => {
      setError(message);
    });
  };

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <h1 className="text-3xl font-bold">Create Watch Room</h1>

        <label className="mt-6 block text-sm font-medium">Room Name</label>

        <input
          value={roomId}
          onChange={(event) => setRoomId(event.target.value)}
          placeholder="Example: movie-night"
          className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 outline-none focus:border-blue-500"
        />

        <div className="mt-6">
          <p className="text-sm font-medium">Video Source</p>

          <div className="mt-3 flex gap-3">
            <button
              type="button"
              onClick={() => {
                setVideoSource("cloudinary");
                setError("");
              }}
              className={`rounded-lg px-5 py-2 font-semibold ${videoSource === "cloudinary"
                ? "bg-blue-600"
                : "bg-slate-800 hover:bg-slate-700"
                }`}
            >
              Cloudinary Video
            </button>

            <button
              type="button"
              onClick={() => {
                setVideoSource("youtube");
                setError("");
              }}
              className={`rounded-lg px-5 py-2 font-semibold ${videoSource === "youtube"
                ? "bg-red-600"
                : "bg-slate-800 hover:bg-slate-700"
                }`}
            >
              YouTube Link
            </button>
          </div>
        </div>

        {videoSource === "cloudinary" && (
          <div className="mt-6">
            <div className="border-t border-slate-800 pt-6">
              <h2 className="text-lg font-semibold">Upload New Video</h2>

              <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                <input
                  type="file"
                  accept="video/*"
                  onChange={(event) =>
                    setSelectedFile(event.target.files?.[0] || null)
                  }
                  className="block w-full text-sm text-slate-300"
                />

                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={loading}
                  className="rounded-lg bg-violet-600 px-5 py-2 font-semibold hover:bg-violet-500 disabled:opacity-60"
                >
                  {loading ? "Uploading..." : "Upload"}
                </button>
              </div>
            </div>

            <div className="mt-6 border-t border-slate-800 pt-6">
              <h2 className="text-lg font-semibold">Select Cloudinary Video</h2>

              {videos.length === 0 ? (
                <p className="mt-3 text-sm text-slate-400">
                  No videos found in the sync-watch Cloudinary folder.
                </p>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {videos.map((video) => {
                    const isSelected =
                      selectedVideo?.publicId === video.publicId;

                    return (
                      <button
                        key={video.publicId}
                        type="button"
                        onClick={() => {
                          setSelectedVideo(video);
                          setError("");
                        }}
                        className={`rounded-xl border p-4 text-left transition ${isSelected
                          ? "border-blue-500 bg-blue-500/10"
                          : "border-slate-700 bg-slate-950 hover:border-slate-500"
                          }`}
                      >
                        <p className="truncate font-medium">{video.title}</p>

                        <p className="mt-1 text-xs text-slate-400">
                          {Math.round(video.duration || 0)} seconds
                        </p>

                        {isSelected && (
                          <p className="mt-3 text-sm font-medium text-blue-400">
                            Selected
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {videoSource === "youtube" && (
          <div className="mt-6 border-t border-slate-800 pt-6">
            <h2 className="text-lg font-semibold">YouTube Video</h2>

            <input
              value={youtubeUrl}
              onChange={(event) => setYoutubeUrl(event.target.value)}
              placeholder="Paste YouTube video link"
              className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 outline-none focus:border-red-500"
            />

            <p className="mt-2 text-sm text-slate-400">
              Example: https://www.youtube.com/watch?v=VIDEO_ID
            </p>
          </div>
        )}

        {error && <p className="mt-5 text-sm text-red-400">{error}</p>}

        <button
          type="button"
          onClick={handleCreateRoom}
          className="mt-6 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold hover:bg-blue-500"
        >
          Create Room
        </button>
      </div>
    </main>
  );
}

export default CreateRoom;