import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom";
import {
  Play,
  Users,
  Video,
  MessageCircle,
  ArrowRight,
} from "lucide-react";

import Navbar from "./components/Navbar";
import CreateRoom from "./pages/createRoom/createRoom";
import JoinRoom from "./pages/joinRoom/joinRoom";
import WatchRoom from "./pages/watchRoom/watchRoom";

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
            className="cursor-pointer rounded-xl border border-zinc-700 px-3.5 py-2 text-sm font-medium transition hover:border-red-500 hover:bg-zinc-900 sm:px-5 sm:text-base"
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
              Create a private watch room, invite your friends or family, and
              enjoy synchronized playback with chat and shared controls.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:gap-4">
              <button
                type="button"
                onClick={() => navigate("/create-room")}
                className="flex cursor-pointer items-center justify-center gap-3 rounded-xl bg-red-600 px-6 py-3.5 text-base font-semibold transition hover:bg-red-500 sm:px-8 sm:py-4 sm:text-lg"
              >
                <Play size={20} />
                Create Room
                <ArrowRight size={18} />
              </button>

              <button
                type="button"
                onClick={() => navigate("/join-room")}
                className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900 px-6 py-3.5 text-base font-semibold transition hover:border-red-500 hover:bg-zinc-800 sm:px-8 sm:py-4 sm:text-lg"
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
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 transition hover:-translate-y-2 hover:border-red-500 sm:rounded-3xl sm:p-8">
            <div className="mb-5 inline-flex rounded-xl bg-red-600 p-3.5 sm:mb-6 sm:p-4">
              <Video size={24} className="sm:h-7 sm:w-7" />
            </div>

            <h3 className="mb-2.5 text-xl font-bold sm:mb-3 sm:text-2xl">
              Perfect Sync
            </h3>

            <p className="text-sm text-zinc-400 sm:text-base">
              Play, pause and seek together. Everyone watches the same moment at
              the same time.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 transition hover:-translate-y-2 hover:border-red-500 sm:rounded-3xl sm:p-8">
            <div className="mb-5 inline-flex rounded-xl bg-red-600 p-3.5 sm:mb-6 sm:p-4">
              <Users size={24} className="sm:h-7 sm:w-7" />
            </div>

            <h3 className="mb-2.5 text-xl font-bold sm:mb-3 sm:text-2xl">
              Invite Anyone
            </h3>

            <p className="text-sm text-zinc-400 sm:text-base">
              Share your room ID and enjoy movies with friends and family from
              anywhere.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 transition hover:-translate-y-2 hover:border-red-500 sm:rounded-3xl sm:p-8">
            <div className="mb-5 inline-flex rounded-xl bg-red-600 p-3.5 sm:mb-6 sm:p-4">
              <MessageCircle size={24} className="sm:h-7 sm:w-7" />
            </div>

            <h3 className="mb-2.5 text-xl font-bold sm:mb-3 sm:text-2xl">
              Live Chat
            </h3>

            <p className="text-sm text-zinc-400 sm:text-base">
              Discuss scenes, react instantly and enjoy every moment together
              while watching.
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