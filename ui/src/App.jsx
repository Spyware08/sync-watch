import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Play,
  Video,
  MonitorUp,
  ArrowRight,
  Mic,
  Loader2,
} from "lucide-react";

import Navbar from "./components/Navbar";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { useAuth } from "./context/authState";
import AuthPage from "./pages/auth/AuthPage";
import CreateRoom from "./pages/createRoom/createRoom";
import CreateScreenShare from "./pages/createScreenShare/createScreenShare";
import JoinRoom from "./pages/joinRoom/joinRoom";
import WatchRoom from "./pages/watchRoom/watchRoom";
import ScreenShareRoom from "./pages/screenShareRoom/screenShareRoom";

function Home() {
  const navigate = useNavigate();

  return (
    <main className="min-h-screen bg-black text-white">
      {/* Navbar */}
      <Navbar
        rightContent={
          <button
            type="button"
            onClick={() => navigate("/join-room")}
            className="hidden cursor-pointer rounded-xl border border-zinc-700 px-3.5 py-2 text-sm font-medium transition hover:border-red-500 hover:bg-zinc-900 sm:inline-flex sm:px-5 sm:text-base"
          >
            Join Room
          </button>
        }
      />

      {/* Hero */}
      <section className="mx-auto flex min-h-[75vh] max-w-7xl items-center px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
        <div className="grid w-full items-center gap-10 sm:gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left */}
          <div>
            <span className="inline-block rounded-full border border-red-500/40 bg-red-500/10 px-3.5 py-1.5 text-xs text-red-400 sm:px-4 sm:py-2 sm:text-sm">
              🎬 Watch together in perfect sync
            </span>

            <h1 className="mt-6 text-4xl font-extrabold leading-tight sm:mt-8 sm:text-5xl md:text-7xl">
              Movie Nights,
              <br />
              <span className="text-red-500">Made Better.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-zinc-400 sm:mt-8 sm:text-lg sm:leading-8">
              Create a private Watch Party for YouTube &amp; Cloudinary videos,
              or open a live Screen Share room with built-in voice chat.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:flex-wrap sm:gap-4">
              <button
                type="button"
                onClick={() => navigate("/create-watch-room")}
                className="flex cursor-pointer items-center justify-center gap-3 rounded-xl bg-red-600 px-6 py-3.5 text-base font-semibold transition hover:bg-red-500 sm:px-7 sm:py-4 sm:text-lg"
              >
                <Play size={20} />
                Watch Room
                <ArrowRight size={18} />
              </button>

              <button
                type="button"
                onClick={() => navigate("/create-screen-share")}
                className="flex cursor-pointer items-center justify-center gap-3 rounded-xl border border-red-500/60 bg-red-500/10 px-6 py-3.5 text-base font-semibold text-red-300 transition hover:border-red-500 hover:bg-red-500/20 sm:px-7 sm:py-4 sm:text-lg"
              >
                <MonitorUp size={20} />
                Screen Share Room
              </button>

              <button
                type="button"
                onClick={() => navigate("/join-room")}
                className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900 px-6 py-3.5 text-base font-semibold transition hover:border-red-500 hover:bg-zinc-800 sm:px-7 sm:py-4 sm:text-lg"
              >
                Join Existing Room
              </button>
            </div>
          </div>

          {/* Right */}
          <div className="relative">
            <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-3xl">
              {/* Fake Player Header */}
              <div className="flex items-center gap-2 border-b border-zinc-800 p-3.5 sm:p-4">
                <div className="h-2.5 w-2.5 rounded-full bg-red-500 sm:h-3 sm:w-3"></div>
                <div className="h-2.5 w-2.5 rounded-full bg-yellow-500 sm:h-3 sm:w-3"></div>
                <div className="h-2.5 w-2.5 rounded-full bg-green-500 sm:h-3 sm:w-3"></div>

                <span className="ml-3 text-xs text-zinc-400 sm:ml-4 sm:text-sm">
                  Watch Room
                </span>
              </div>

              {/* Fake Player */}
              <div className="flex h-[220px] items-center justify-center bg-gradient-to-br from-zinc-900 to-black px-4 sm:h-[320px]">
                <div className="text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-600 sm:h-24 sm:w-24">
                    <Play
                      size={28}
                      fill="white"
                      className="sm:h-10 sm:w-10"
                    />
                  </div>

                  <h3 className="mt-4 text-xl font-bold sm:mt-6 sm:text-2xl">
                    Ready to Watch
                  </h3>

                  <p className="mt-1.5 text-sm text-zinc-400 sm:mt-2 sm:text-base">
                    Invite friends and start streaming.
                  </p>
                </div>
              </div>

              {/* Bottom Controls */}
              <div className="flex items-center justify-between border-t border-zinc-800 p-4 sm:p-5">
                <span className="text-xs text-zinc-400 sm:text-sm">
                  👥 4 Friends Online
                </span>

                <span className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium sm:px-3 sm:text-sm">
                  LIVE
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6 sm:pb-24 sm:pt-0">
        <h2 className="mb-8 text-center text-2xl font-bold sm:mb-10 sm:text-4xl">
          Why Choose SyncWatch?
        </h2>

        <div className="grid gap-5 sm:gap-8 md:grid-cols-3">
          <div
            onClick={() => navigate("/create-watch-room")}
            className="cursor-pointer rounded-2xl border border-zinc-800 bg-zinc-900 p-6 transition hover:-translate-y-2 hover:border-red-500 sm:rounded-3xl sm:p-8"
          >
            <div className="mb-5 inline-flex rounded-xl bg-red-600 p-3.5 sm:mb-6 sm:p-4">
              <Video size={24} className="sm:h-7 sm:w-7" />
            </div>

            <h3 className="mb-2.5 text-xl font-bold sm:mb-3 sm:text-2xl">
              YouTube &amp; Cloudinary
            </h3>

            <p className="text-sm text-zinc-400 sm:text-base">
              Play, pause, and seek together in a dedicated watch room for
              YouTube links and uploaded Cloudinary videos.
            </p>
          </div>

          <div
            onClick={() => navigate("/create-screen-share")}
            className="cursor-pointer rounded-2xl border border-zinc-800 bg-zinc-900 p-6 transition hover:-translate-y-2 hover:border-red-500 sm:rounded-3xl sm:p-8"
          >
            <div className="mb-5 inline-flex rounded-xl bg-red-600 p-3.5 sm:mb-6 sm:p-4">
              <MonitorUp size={24} className="sm:h-7 sm:w-7" />
            </div>

            <h3 className="mb-2.5 text-xl font-bold sm:mb-3 sm:text-2xl">
              Live Screen Share
            </h3>

            <p className="text-sm text-zinc-400 sm:text-base">
              Open a dedicated screen share room to stream any tab, app window,
              or display with system audio in real time.
            </p>
          </div>

          <div
            onClick={() => navigate("/join-room")}
            className="cursor-pointer rounded-2xl border border-zinc-800 bg-zinc-900 p-6 transition hover:-translate-y-2 hover:border-red-500 sm:rounded-3xl sm:p-8"
          >
            <div className="mb-5 inline-flex rounded-xl bg-red-600 p-3.5 sm:mb-6 sm:p-4">
              <Mic size={24} className="sm:h-7 sm:w-7" />
            </div>

            <h3 className="mb-2.5 text-xl font-bold sm:mb-3 sm:text-2xl">
              Voice Chat &amp; Rooms
            </h3>

            <p className="text-sm text-zinc-400 sm:text-base">
              Talk live with up to 4 participants in any room with automatic
              speaker indicators and host permissions.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-800 px-4 py-6 text-center text-sm text-zinc-500 sm:py-8 sm:text-base">
        © {new Date().getFullYear()} SyncWatch • Built for movie lovers 🍿
      </footer>
    </main>
  );
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-white">
        <div className="flex items-center gap-3 text-sm text-zinc-400">
          <Loader2 size={20} className="animate-spin text-red-500" />
          <span>Checking session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const params = new URLSearchParams(location.search);
    const isOAuthCallback =
      params.has("code") ||
      params.has("error") ||
      location.hash.includes("access_token=") ||
      location.hash.includes("error=");

    if (isOAuthCallback) {
      return (
        <Navigate to={`/auth${location.search}${location.hash}`} replace />
      );
    }

    return (
      <Navigate
        to="/auth"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return children;
}

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/login" element={<Navigate to="/auth" replace />} />
          <Route
            path="/register"
            element={<Navigate to="/auth?mode=register" replace />}
          />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Home />
              </ProtectedRoute>
            }
          />
          <Route
            path="/create-watch-room"
            element={
              <ProtectedRoute>
                <CreateRoom />
              </ProtectedRoute>
            }
          />
          <Route
            path="/create-room"
            element={
              <ProtectedRoute>
                <CreateRoom />
              </ProtectedRoute>
            }
          />
          <Route
            path="/create-screen-share"
            element={
              <ProtectedRoute>
                <CreateScreenShare />
              </ProtectedRoute>
            }
          />
          <Route
            path="/join-room"
            element={
              <ProtectedRoute>
                <JoinRoom />
              </ProtectedRoute>
            }
          />
          <Route
            path="/watch-room/:roomId"
            element={
              <ProtectedRoute>
                <WatchRoom />
              </ProtectedRoute>
            }
          />
          <Route
            path="/room/:roomId"
            element={
              <ProtectedRoute>
                <WatchRoom />
              </ProtectedRoute>
            }
          />
          <Route
            path="/screen-share/:roomId"
            element={
              <ProtectedRoute>
                <ScreenShareRoom />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;