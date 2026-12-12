import { useNavigate } from "react-router-dom";
import { LogIn, LogOut, Tv, User } from "lucide-react";
import { useAuth } from "../context/authState";

function Navbar({ rightContent, showAuth = true }) {
  const navigate = useNavigate();
  const { user, loading, logout } = useAuth();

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

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {rightContent}

          {showAuth && !loading && (
            user ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 sm:px-3 sm:py-2 sm:text-sm">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="h-4 w-4 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <User size={14} className="shrink-0 text-red-500" />
                  )}
                  <span className="max-w-20 truncate sm:max-w-28">
                    {user.name}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={logout}
                  title="Logout"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-red-500 hover:bg-zinc-900 sm:px-3 sm:py-2 sm:text-sm"
                >
                  <LogOut size={14} />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate("/auth")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-500 sm:px-4 sm:text-sm"
              >
                <LogIn size={14} />
                <span>Login</span>
              </button>
            )
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
