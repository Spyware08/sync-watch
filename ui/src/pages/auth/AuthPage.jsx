import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Mic,
  MonitorUp,
  Play,
  ShieldCheck,
  Sparkles,
  Tv,
  User,
  UserPlus,
} from "lucide-react";
import { useAuth } from "../../context/authState";
import { useToast } from "../../context/toastState";
import {
  getSupabaseClient,
  isGoogleProviderEnabled,
  resolveOAuthCallbackSession,
} from "../../lib/supabase";

const OAUTH_REDIRECT_STORAGE_KEY = "syncwatch_oauth_redirect";

const HIGHLIGHTS = [
  {
    icon: Play,
    title: "Synced Video Rooms",
    description:
      "Stream YouTube links or uploaded Cloudinary videos with shared play, pause, and seek.",
  },
  {
    icon: MonitorUp,
    title: "Real-Time Screen Share",
    description:
      "Broadcast a browser tab, app window, or full screen with crystal-clear audio.",
  },
  {
    icon: Mic,
    title: "Live Voice & Host Controls",
    description:
      "Chat live with up to 4 friends per room with join approvals and speaker indicators.",
  },
];

function readOAuthCallbackParams() {
  if (typeof window === "undefined") {
    return { hasCallbackSession: false, oauthError: "" };
  }

  const query = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hash = new URLSearchParams(hashRaw);

  const oauthError =
    query.get("error_description") ||
    query.get("error") ||
    hash.get("error_description") ||
    hash.get("error") ||
    "";

  const hasCallbackSession =
    Boolean(query.get("code")) || Boolean(hash.get("access_token"));

  return { hasCallbackSession, oauthError };
}

function GoogleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-5 w-5 shrink-0"
    >
      <path
        fill="#EA4335"
        d="M12 10.2v3.92h5.45c-.24 1.26-.96 2.33-2.04 3.04l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.48 0-.72-.06-1.41-.19-2.04H12z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.75 0 5.06-.91 6.75-2.48l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A10.19 10.19 0 0 0 12 22z"
      />
      <path
        fill="#4A90E2"
        d="M6.3 13.74A6.12 6.12 0 0 1 5.98 12c0-.6.11-1.19.32-1.74V7.62H2.89A10.19 10.19 0 0 0 1.8 12c0 1.64.39 3.2 1.09 4.38l3.41-2.64z"
      />
      <path
        fill="#FBBC05"
        d="M12 6.06c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.02 14.74 2 12 2A10.19 10.19 0 0 0 2.89 7.62l3.41 2.64C7.1 7.85 9.35 6.06 12 6.06z"
      />
    </svg>
  );
}

function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get("mode") === "register" ? "register" : "login";

  const [initialOAuth] = useState(() => readOAuthCallbackParams());
  const [name, setName] = useState("");
  const [email, setEmail] = useState("bruce@demo.com");
  const [password, setPassword] = useState("12345678");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(
    () => initialOAuth.hasCallbackSession
  );
  const [error, setError] = useState(() => initialOAuth.oauthError);

  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { login, register, loginWithGoogle, isAuthenticated, loading } =
    useAuth();

  const redirectTarget = location.state?.from;

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate(redirectTarget || "/", { replace: true });
    }
  }, [isAuthenticated, loading, navigate, redirectTarget]);

  useEffect(() => {
    if (initialOAuth.oauthError) {
      window.history.replaceState(null, "", "/auth");
      return;
    }

    if (!initialOAuth.hasCallbackSession) return;

    let ignore = false;
    const callbackKey = window.location.href;

    const completeGoogleSignIn = async () => {
      try {
        const { supabase, session } =
          await resolveOAuthCallbackSession(callbackKey);
        const signedInUser = await loginWithGoogle(session.access_token);
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});

        if (ignore) return;

        toast.success(
          "Signed in with Google",
          signedInUser?.name ? `Welcome, ${signedInUser.name}!` : ""
        );

        let nextPath = "/";
        try {
          nextPath =
            sessionStorage.getItem(OAUTH_REDIRECT_STORAGE_KEY) || "/";
          sessionStorage.removeItem(OAUTH_REDIRECT_STORAGE_KEY);
        } catch {
          // Ignore storage errors
        }

        navigate(nextPath, { replace: true });
      } catch (err) {
        if (ignore) return;
        window.history.replaceState(null, "", "/auth");
        setError(
          err.response?.data?.message ||
            err.message ||
            "Could not complete Google sign-in"
        );
        setGoogleLoading(false);
      }
    };

    completeGoogleSignIn();

    return () => {
      ignore = true;
    };
  }, [initialOAuth, loginWithGoogle, navigate, toast]);

  const isRegister = mode === "register";
  const passwordValid = password.length >= 6;
  const busy = submitting || googleLoading;

  const handleModeChange = (nextMode) => {
    if (busy) return;
    setError("");
    if (nextMode === "register") {
      setSearchParams({ mode: "register" }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const handleGoogleSignIn = async () => {
    if (busy) return;

    try {
      setGoogleLoading(true);
      setError("");

      const supabase = await getSupabaseClient();
      if (!supabase) {
        setError("Google sign-in is not configured on the server.");
        setGoogleLoading(false);
        return;
      }

      const googleEnabled = await isGoogleProviderEnabled();
      if (!googleEnabled) {
        setError(
          "Google sign-in is not enabled in Supabase yet. Enable the Google provider in your Supabase Dashboard under Authentication → Providers → Google."
        );
        setGoogleLoading(false);
        return;
      }

      try {
        sessionStorage.setItem(
          OAUTH_REDIRECT_STORAGE_KEY,
          redirectTarget || "/"
        );
      } catch {
        // Ignore storage errors
      }

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth`,
        },
      });

      if (oauthError) {
        setError(oauthError.message || "Could not start Google sign-in");
        setGoogleLoading(false);
      }
    } catch (err) {
      setError(err.message || "Could not connect to Google sign-in");
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (isRegister && trimmedName.length < 2) {
      setError("Name must be at least 2 characters");
      return;
    }

    if (!trimmedEmail) {
      setError("Please enter your email address");
      return;
    }

    if (!passwordValid) {
      setError("Password must be at least 6 characters");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      if (isRegister) {
        const createdUser = await register({
          name: trimmedName,
          email: trimmedEmail,
          password,
        });
        toast.success(
          "Account created!",
          createdUser?.name ? `Welcome to SyncWatch, ${createdUser.name}!` : ""
        );
      } else {
        const loggedInUser = await login({ email: trimmedEmail, password });
        toast.success(
          "Logged in successfully",
          loggedInUser?.name ? `Welcome back, ${loggedInUser.name}!` : ""
        );
      }

      navigate(redirectTarget || "/", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (isRegister ? "Could not create account" : "Could not sign in")
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || (initialOAuth.hasCallbackSession && googleLoading && !error)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black text-white">
        <div className="flex items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-950 px-5 py-3.5 text-sm text-zinc-300 shadow-xl">
          <Loader2 size={18} className="animate-spin text-red-500" />
          <span>
            {googleLoading
              ? "Completing Google sign-in..."
              : "Checking your session..."}
          </span>
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050507] text-white">
      {/* Ambient background glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-32 h-[420px] w-[420px] rounded-full bg-red-600/15 blur-[130px]" />
        <div className="absolute right-[-120px] bottom-[-140px] h-[460px] w-[460px] rounded-full bg-red-700/10 blur-[140px]" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-10 border-b border-zinc-900/90 bg-black/50 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:h-20 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-gradient-to-br from-red-500 to-red-700 p-2 shadow-lg shadow-red-600/20">
              <Tv size={20} className="text-white" />
            </div>
            <span className="text-xl font-bold tracking-wide text-white sm:text-2xl">
              Sync<span className="text-red-500">Watch</span>
            </span>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            <span>Private Watch Parties</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <section className="relative z-10 mx-auto grid min-h-[calc(100vh-5rem)] max-w-7xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:py-12">
        {/* Left Showcase */}
        <div className="order-2 lg:order-1 lg:col-span-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3.5 py-1.5 text-xs font-medium text-red-300">
            <Sparkles size={14} className="text-red-400" />
            Watch together from anywhere
          </span>

          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
            Movie Nights,
            <br />
            <span className="bg-gradient-to-r from-red-400 via-red-500 to-orange-400 bg-clip-text text-transparent">
              Perfectly In Sync.
            </span>
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
            Sign in with Google or email to host private watch parties, share
            your screen, and talk live with friends in real time.
          </p>

          <div className="mt-8 grid gap-3.5 sm:gap-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-4 rounded-2xl border border-zinc-800/80 bg-zinc-950/70 p-4 backdrop-blur-sm transition hover:border-zinc-700"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-500/25 bg-red-500/10 text-red-400">
                    <Icon size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white sm:text-base">
                      {item.title}
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-400 sm:text-sm">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="order-1 lg:order-2 lg:col-span-6">
          <div className="mx-auto w-full max-w-md overflow-hidden rounded-3xl border border-zinc-800/90 bg-zinc-950/90 shadow-[0_24px_80px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            <div className="h-1 w-full bg-gradient-to-r from-red-600 via-red-500 to-orange-500" />

            <form onSubmit={handleSubmit} className="p-6 sm:p-8">
              {redirectTarget && redirectTarget !== "/" && (
                <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                  <ShieldCheck size={16} className="shrink-0 text-red-400" />
                  <span>
                    Sign in or create an account to continue to your room.
                  </span>
                </div>
              )}

              {/* Mode Selector */}
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleModeChange("login")}
                  className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed ${
                    !isRegister
                      ? "bg-gradient-to-r from-red-600 to-red-500 text-white shadow-md shadow-red-600/25"
                      : "text-zinc-400 hover:bg-zinc-800/60 hover:text-white"
                  }`}
                >
                  <LogIn size={16} />
                  Login
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleModeChange("register")}
                  className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed ${
                    isRegister
                      ? "bg-gradient-to-r from-red-600 to-red-500 text-white shadow-md shadow-red-600/25"
                      : "text-zinc-400 hover:bg-zinc-800/60 hover:text-white"
                  }`}
                >
                  <UserPlus size={16} />
                  Create Account
                </button>
              </div>

              <div className="mt-6">
                <h2 className="text-2xl font-bold tracking-tight text-white sm:text-[1.7rem]">
                  {isRegister ? "Create your account" : "Welcome back"}
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  {isRegister
                    ? "Set up your profile to host and join SyncWatch rooms."
                    : "Enter your credentials to jump back into your rooms."}
                </p>
              </div>

              {/* Google Auth Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busy}
                className="mt-5 flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-zinc-700/90 bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:border-zinc-500 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {googleLoading ? (
                  <>
                    <Loader2 size={18} className="animate-spin text-zinc-300" />
                    <span>Connecting to Google...</span>
                  </>
                ) : (
                  <>
                    <GoogleIcon />
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-zinc-800" />
                <span className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
                  or with email
                </span>
                <div className="h-px flex-1 bg-zinc-800" />
              </div>

              <div className="space-y-4">
                {isRegister && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-xs font-semibold uppercase tracking-wider text-zinc-400"
                    >
                      Display Name
                    </label>
                    <div className="relative mt-2">
                      <User
                        size={17}
                        className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-zinc-500"
                      />
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        maxLength={100}
                        onChange={(event) => {
                          setName(event.target.value);
                          if (error) setError("");
                        }}
                        placeholder="Alex"
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 py-3 pr-4 pl-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-500/20 sm:text-base"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold uppercase tracking-wider text-zinc-400"
                  >
                    Email Address
                  </label>
                  <div className="relative mt-2">
                    <Mail
                      size={17}
                      className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-zinc-500"
                    />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        if (error) setError("");
                      }}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 py-3 pr-4 pl-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-500/20 sm:text-base"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold uppercase tracking-wider text-zinc-400"
                    >
                      Password
                    </label>
                    {isRegister && password.length > 0 && (
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          passwordValid ? "text-emerald-400" : "text-zinc-400"
                        }`}
                      >
                        <CheckCircle2 size={12} />
                        {passwordValid
                          ? "Strong enough"
                          : `${6 - password.length} more chars needed`}
                      </span>
                    )}
                  </div>
                  <div className="relative mt-2">
                    <Lock
                      size={17}
                      className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-zinc-500"
                    />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        isRegister ? "new-password" : "current-password"
                      }
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (error) setError("");
                      }}
                      placeholder="At least 6 characters"
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 py-3 pr-11 pl-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-500/20 sm:text-base"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-md p-1 text-zinc-500 transition hover:text-zinc-200"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>
              </div>

              {error && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                  <AlertCircle size={17} className="mt-0.5 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-red-500 px-4 py-3.5 text-base font-semibold text-white shadow-lg shadow-red-600/25 transition hover:from-red-500 hover:to-red-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    {isRegister ? "Creating account..." : "Signing in..."}
                  </>
                ) : (
                  <>
                    {isRegister ? "Create Account" : "Sign In"}
                    <ArrowRight size={18} />
                  </>
                )}
              </button>

              <div className="mt-6 border-t border-zinc-800/80 pt-5 text-center">
                <p className="text-sm text-zinc-400">
                  {isRegister
                    ? "Already have a SyncWatch account?"
                    : "New to SyncWatch?"}{" "}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleModeChange(isRegister ? "login" : "register")
                    }
                    className="cursor-pointer font-semibold text-red-400 transition hover:text-red-300 disabled:cursor-not-allowed"
                  >
                    {isRegister ? "Login here" : "Create an account"}
                  </button>
                </p>
              </div>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}

export default AuthPage;
