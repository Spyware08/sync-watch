import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom";
import CreateRoom from "./pages/createRoom/createRoom";
import JoinRoom from "./pages/joinRoom/joinRoom";
import WatchRoom from "./pages/watchRoom/watchRoom";

function Home() {
  const navigate = useNavigate();

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto flex min-h-[80vh] max-w-4xl flex-col items-center justify-center text-center">
        <h1 className="text-4xl font-bold sm:text-6xl">Sync Watch</h1>

        <p className="mt-4 text-slate-400">
          Watch videos together with friends in sync.
        </p>

        <div className="mt-10 flex flex-col gap-4 sm:flex-row">
          <button
            onClick={() => navigate("/create-room")}
            className="rounded-xl bg-blue-600 px-7 py-3 font-semibold hover:bg-blue-500"
          >
            Create Room
          </button>

          <button
            onClick={() => navigate("/join-room")}
            className="rounded-xl border border-slate-700 bg-slate-900 px-7 py-3 font-semibold hover:bg-slate-800"
          >
            Join Room
          </button>
        </div>
      </div>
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