import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  CirclePlay,
  Film,
  Loader2,
  Play,
  Upload,
  Video,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import socket from "../../api/socket";
import { getVideosApi, uploadVideoApi } from "../../api/videoApi";
import { getYouTubeVideoId } from "../../utils/youtube";

function formatDuration(seconds) {
  const total = Math.round(seconds || 0);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

function CreateRoom() {
  const [roomId, setRoomId] = useState("");
  const [videoSource, setVideoSource] = useState("cloudinary");

  const [selectedFile, setSelectedFile] = useState(null);
  const [videos, setVideos] = useState([]);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [selectedVideo, setSelectedVideo] = useState(null);

  const [youtubeUrl, setYoutubeUrl] = useState("");

  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    let ignore = false;

    const loadVideos = async () => {
      try {
        const response = await getVideosApi();
        if (!ignore) {
          setVideos(response.data.videos || []);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err.response?.data?.message || "Could not load Cloudinary videos"
          );
        }
      } finally {
        if (!ignore) {
          setLoadingVideos(false);
        }
      }
    };

    loadVideos();

    return () => {
      ignore = true;
    };
  }, []);

  const handleUpload = async () => {
    if (!selectedFile) {
      setError("Select a video file first");
      return;
    }

    try {
      setUploading(true);
      setError("");

      const formData = new FormData();
      formData.append("video", selectedFile);

      const response = await uploadVideoApi(formData);
      const uploadedVideo = response.data.video;

      setVideos((oldVideos) => [...oldVideos, uploadedVideo]);
      setSelectedVideo(uploadedVideo);
      setSelectedFile(null);
    } catch (err) {
      setError(err.response?.data?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleCreateRoom = (event) => {
    event.preventDefault();
    if (creating) return;

    const finalRoomId = roomId.trim();

    if (!finalRoomId) {
      setError("Enter a room name");
      return;
    }

    if (videoSource === "cloudinary" && !selectedVideo) {
      setError("Select or upload a Cloudinary video");
      return;
    }

    if (videoSource === "youtube") {
      if (!youtubeUrl.trim()) {
        setError("Paste a YouTube video link");
        return;
      }

      if (!getYouTubeVideoId(youtubeUrl)) {
        setError("Enter a valid YouTube video URL");
        return;
      }
    }

    const videoUrl =
      videoSource === "cloudinary"
        ? selectedVideo.videoUrl
        : youtubeUrl.trim();

    setError("");
    setCreating(true);

    const handleCreated = ({ roomId: createdRoomId }) => {
      socket.off("room-error", handleRoomError);
      setCreating(false);
      navigate(`/room/${createdRoomId}`);
    };

    const handleRoomError = ({ message }) => {
      socket.off("room-created", handleCreated);
      setCreating(false);
      setError(message);
    };

    socket.once("room-created", handleCreated);
    socket.once("room-error", handleRoomError);

    socket.emit("create-room", {
      roomId: finalRoomId,
      videoUrl,
      videoType: videoSource,
    });
  };

  const parsedYouTubeId =
    videoSource === "youtube" ? getYouTubeVideoId(youtubeUrl) : "";

  return (
<<<<<<< HEAD
    <main className="min-h-screen bg-black text-white">
      <Navbar
        rightContent={
          <button
            type="button"
            onClick={() => navigate("/join-room")}
            className="cursor-pointer rounded-xl border border-zinc-700 px-3.5 py-2 text-xs font-medium transition hover:border-red-500 hover:bg-zinc-900 sm:px-5 sm:text-sm"
          >
            Join Room
          </button>
        }
      />
=======
    <main className="min-h-screen  bg-black px-6 py-10 text-white">
      <div className="mx-auto max-w-3xl rounded-2xl border  border-zinc-800 p-6">
        <h1 className="text-3xl font-bold">Create Watch Room</h1>

        <label className="mt-6 block text-sm font-medium">Room Name</label>

        <input
          value={roomId}
          onChange={(event) => setRoomId(event.target.value)}
          placeholder="Example: movie-night"
          className="mt-2 w-full rounded-lg border border-red-5 00 bg-slate-950 px-4 py-3 outline-none focus:border-blue-500"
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
                  className="rounded-lg bg-red-600 px-5 py-2 font-semibold hover:bg-red-500 disabled:opacity-60"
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
                          ? "border-red-500 bg-red-500/10"
                          : "border-slate-700 bg-slate-950 hover:border-slate-500"
                          }`}
                      >
                        <p className="truncate font-medium">{video.title}</p>

                        <p className="mt-1 text-xs text-slate-400">
                          {Math.round(video.duration || 0)} seconds
                        </p>

                        {isSelected && (
                          <p className="mt-3 text-sm font-medium text-red-400">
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
>>>>>>> f703ce6279be561f906719b0651cdc51997588a4

      <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <button
          type="button"
<<<<<<< HEAD
          onClick={() => navigate("/")}
          className="mb-5 inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-400 transition hover:text-white sm:mb-6"
=======
          onClick={handleCreateRoom}
          className="mt-6 w-full rounded-lg bg-red-600 px-4 py-3 font-semibold hover:bg-red-500"
>>>>>>> f703ce6279be561f906719b0651cdc51997588a4
        >
          <ArrowLeft size={16} />
          Back to Home
        </button>

        <form
          onSubmit={handleCreateRoom}
          className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:rounded-3xl sm:p-8"
        >
          <div className="border-b border-zinc-800 pb-5 sm:pb-6">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Create Watch <span className="text-red-500">Room</span>
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Pick a room code and choose a video source to watch together in
              sync.
            </p>
          </div>

          <div className="mt-6">
            <label
              htmlFor="room-name"
              className="block text-sm font-medium text-zinc-300"
            >
              Room Name
            </label>

            <input
              id="room-name"
              value={roomId}
              onChange={(event) => {
                setRoomId(event.target.value);
                if (error) setError("");
              }}
              placeholder="Example: movie-night"
              className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white placeholder-zinc-500 outline-none transition focus:border-red-500"
            />
          </div>

          <div className="mt-6">
            <p className="text-sm font-medium text-zinc-300">Video Source</p>

            <div className="mt-3 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setVideoSource("cloudinary");
                  setError("");
                }}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  videoSource === "cloudinary"
                    ? "border-red-500 bg-red-600 text-white"
                    : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800"
                }`}
              >
                <Video size={18} />
                Cloudinary Video
              </button>

              <button
                type="button"
                onClick={() => {
                  setVideoSource("youtube");
                  setError("");
                }}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  videoSource === "youtube"
                    ? "border-red-500 bg-red-600 text-white"
                    : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800"
                }`}
              >
                <CirclePlay size={18} />
                YouTube Link
              </button>
            </div>
          </div>

          {videoSource === "cloudinary" && (
            <div className="mt-6 space-y-6">
              <div className="border-t border-zinc-800 pt-6">
                <h2 className="text-base font-semibold text-white">
                  Upload New Video
                </h2>

                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/70 px-4 py-3 text-sm text-zinc-300 transition hover:border-red-500">
                    <Upload size={18} className="shrink-0 text-red-500" />
                    <span className="truncate">
                      {selectedFile
                        ? selectedFile.name
                        : "Choose a video file..."}
                    </span>
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(event) => {
                        setSelectedFile(event.target.files?.[0] || null);
                        if (error) setError("");
                      }}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={handleUpload}
                    disabled={uploading || !selectedFile}
                    className="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition hover:border-red-500 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    {uploading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload size={16} />
                        Upload
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="border-t border-zinc-800 pt-6">
                <h2 className="text-base font-semibold text-white">
                  Select Library Video
                </h2>

                {loadingVideos ? (
                  <div className="mt-4 flex items-center gap-2 text-sm text-zinc-400">
                    <Loader2 size={16} className="animate-spin text-red-500" />
                    Loading videos...
                  </div>
                ) : videos.length === 0 ? (
                  <p className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 text-sm text-zinc-400">
                    No videos found in the sync-watch Cloudinary folder yet.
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
                          className={`min-w-0 cursor-pointer rounded-2xl border p-4 text-left transition ${
                            isSelected
                              ? "border-red-500 bg-red-500/10"
                              : "border-zinc-800 bg-zinc-900 hover:border-zinc-600"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <Film
                                size={16}
                                className={
                                  isSelected
                                    ? "shrink-0 text-red-400"
                                    : "shrink-0 text-zinc-400"
                                }
                              />
                              <p className="truncate font-medium text-white">
                                {video.title}
                              </p>
                            </div>

                            {isSelected && (
                              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
                                <Check size={12} />
                              </span>
                            )}
                          </div>

                          <p className="mt-2 text-xs text-zinc-400">
                            Duration: {formatDuration(video.duration)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {videoSource === "youtube" && (
            <div className="mt-6 border-t border-zinc-800 pt-6">
              <label
                htmlFor="youtube-url"
                className="block text-base font-semibold text-white"
              >
                YouTube Video Link
              </label>

              <input
                id="youtube-url"
                value={youtubeUrl}
                onChange={(event) => {
                  setYoutubeUrl(event.target.value);
                  if (error) setError("");
                }}
                placeholder="https://www.youtube.com/watch?v=..."
                className="mt-3 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white placeholder-zinc-500 outline-none transition focus:border-red-500"
              />

              <p className="mt-2 text-xs text-zinc-400">
                Supports youtube.com/watch, youtu.be, Shorts, and Live links.
              </p>

              {youtubeUrl.trim() && (
                <p
                  className={`mt-2 text-xs font-medium ${
                    parsedYouTubeId ? "text-emerald-400" : "text-amber-400"
                  }`}
                >
                  {parsedYouTubeId
                    ? `Valid YouTube video detected (${parsedYouTubeId})`
                    : "Could not detect a valid YouTube video ID from this URL"}
                </p>
              )}
            </div>
          )}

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
                Creating Room...
              </>
            ) : (
              <>
                <Play size={18} />
                Create Room
              </>
            )}
          </button>
        </form>
      </section>
    </main>
  );
}

export default CreateRoom;
