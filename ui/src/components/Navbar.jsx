import { useNavigate } from "react-router-dom";
import { Tv } from "lucide-react";

function Navbar({ rightContent }) {
  const navigate = useNavigate();

  return (
    <nav className="border-b border-zinc-800 bg-black/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:h-20 sm:px-6">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left transition hover:opacity-90 sm:gap-3"
        >
          <div className="shrink-0 rounded-xl bg-red-600 p-1.5 sm:p-2">
            <Tv size={20} className="text-white sm:h-[22px] sm:w-[22px]" />
          </div>

          <span className="truncate text-xl font-bold tracking-wide text-white sm:text-2xl">
            Sync<span className="text-red-500">Watch</span>
          </span>
        </button>

        <div className="shrink-0">{rightContent}</div>
      </div>
    </nav>
  );
}

export default Navbar;
