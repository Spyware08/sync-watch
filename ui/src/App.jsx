import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom";
import {
  Play,
  Users,
  Video,
  MessageCircle,
  ArrowRight,
  Tv,
} from "lucide-react";

import CreateRoom from "./pages/createRoom/createRoom";
import JoinRoom from "./pages/joinRoom/joinRoom";
import WatchRoom from "./pages/watchRoom/watchRoom";

function Home() {
  const navigate = useNavigate();

  return (
    <main className="min-h-screen bg-black text-white">
      {/* Navbar */}
      <nav className="border-b border-zinc-800">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-red-600 p-2">
              <Tv size={22} />
            </div>

            <h1 className="text-2xl font-bold tracking-wide">
              Sync<span className="text-red-500">Watch</span>
            </h1>
          </div>

          <button
            onClick={() => navigate("/join-room")}
            className="rounded-xl border border-zinc-700 px-5 py-2 transition hover:border-red-500 hover:bg-zinc-900"
          >
            Join Room
          </button>
        </div>
      </nav>

      {/* Hero */}
      <section className="mx-auto flex min-h-[75vh] max-w-7xl items-center px-6">
        <div className="grid w-full items-center gap-16 lg:grid-cols-2">
          {/* Left */}
          <div>
            <span className="rounded-full border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-400">
              🎬 Watch together in perfect sync
            </span>

            <h1 className="mt-8 text-5xl font-extrabold leading-tight md:text-7xl">
              Movie Nights,
              <br />
              <span className="text-red-500">Made Better.</span>
            </h1>

            <p className="mt-8 max-w-xl text-lg leading-8 text-zinc-400">
              Create a private watch room, invite your friends or family, and
              enjoy synchronized playback with chat and shared controls.
            </p>

            <div className="mt-10 flex flex-col gap-4 sm:flex-row">
              <button
                onClick={() => navigate("/create-room")}
                className="flex items-center justify-center gap-3 rounded-xl bg-red-600 px-8 py-4 text-lg font-semibold transition hover:bg-red-500"
              >
                <Play size={20} />
                Create Room
                <ArrowRight size={18} />
              </button>

              <button
                onClick={() => navigate("/join-room")}
                className="rounded-xl border border-zinc-700 bg-zinc-900 px-8 py-4 text-lg font-semibold transition hover:border-red-500 hover:bg-zinc-800"
              >
                Join Existing Room
              </button>
            </div>
          </div>

          {/* Right */}
          <div className="relative">
            <div className="rounded-3xl border border-zinc-800 bg-zinc-950 shadow-2xl">
              {/* Fake Player Header */}
              <div className="flex items-center gap-2 border-b border-zinc-800 p-4">
                <div className="h-3 w-3 rounded-full bg-red-500"></div>
                <div className="h-3 w-3 rounded-full bg-yellow-500"></div>
                <div className="h-3 w-3 rounded-full bg-green-500"></div>

                <span className="ml-4 text-sm text-zinc-400">
                  Watch Room
                </span>
              </div>

              {/* Fake Player */}
              <div className="flex h-[320px] items-center justify-center bg-gradient-to-br from-zinc-900 to-black">
                <div className="text-center">
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-red-600">
                    <Play size={40} fill="white" />
                  </div>

                  <h3 className="mt-6 text-2xl font-bold">
                    Ready to Watch
                  </h3>

                  <p className="mt-2 text-zinc-400">
                    Invite friends and start streaming.
                  </p>
                </div>
              </div>

              {/* Bottom Controls */}
              <div className="flex items-center justify-between border-t border-zinc-800 p-5">
                <span className="text-sm text-zinc-400">
                  👥 4 Friends Online
                </span>

                <span className="rounded-lg bg-red-600 px-3 py-1 text-sm">
                  LIVE
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-6 pb-24">
        <h2 className="mb-10 text-center text-4xl font-bold">
          Why Choose SyncWatch?
        </h2>

        <div className="grid gap-8 md:grid-cols-3">
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-8 transition hover:-translate-y-2 hover:border-red-500">
            <div className="mb-6 inline-flex rounded-xl bg-red-600 p-4">
              <Video size={28} />
            </div>

            <h3 className="mb-3 text-2xl font-bold">
              Perfect Sync
            </h3>

            <p className="text-zinc-400">
              Play, pause and seek together. Everyone watches the same moment at
              the same time.
            </p>
          </div>

          <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-8 transition hover:-translate-y-2 hover:border-red-500">
            <div className="mb-6 inline-flex rounded-xl bg-red-600 p-4">
              <Users size={28} />
            </div>

            <h3 className="mb-3 text-2xl font-bold">
              Invite Anyone
            </h3>

            <p className="text-zinc-400">
              Share your room ID and enjoy movies with friends and family from
              anywhere.
            </p>
          </div>

          <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-8 transition hover:-translate-y-2 hover:border-red-500">
            <div className="mb-6 inline-flex rounded-xl bg-red-600 p-4">
              <MessageCircle size={28} />
            </div>

            <h3 className="mb-3 text-2xl font-bold">
              Live Chat
            </h3>

            <p className="text-zinc-400">
              Discuss scenes, react instantly and enjoy every moment together
              while watching.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-800 py-8 text-center text-zinc-500">
        © {new Date().getFullYear()} SyncWatch • Built for movie lovers 🍿
      </footer>
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/create-room" element={<CreateRoom />} />
        <Route path="/join-room" element={<JoinRoom />} />
        <Route path="/room/:roomId" element={<WatchRoom />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;