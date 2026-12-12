import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Info, UserPlus, X } from "lucide-react";
import { ToastContext } from "./toastState";

const TOAST_DURATION_MS = 3800;
const MAX_TOASTS = 4;

const VARIANT_STYLES = {
  success: {
    container: "border-emerald-500/40 bg-zinc-950/95 shadow-emerald-950/30",
    iconWrap: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    Icon: CheckCircle2,
  },
  error: {
    container: "border-red-500/40 bg-zinc-950/95 shadow-red-950/30",
    iconWrap: "bg-red-500/15 text-red-400 border-red-500/30",
    Icon: AlertCircle,
  },
  info: {
    container: "border-zinc-700/80 bg-zinc-950/95 shadow-black/50",
    iconWrap: "bg-red-500/15 text-red-400 border-red-500/30",
    Icon: Info,
  },
  join: {
    container: "border-sky-500/40 bg-zinc-950/95 shadow-sky-950/30",
    iconWrap: "bg-sky-500/15 text-sky-400 border-sky-500/30",
    Icon: UserPlus,
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const nextIdRef = useRef(1);

  const dismiss = useCallback((id) => {
    const timerId = timersRef.current.get(id);
    if (timerId) {
      clearTimeout(timerId);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    ({ title, description = "", variant = "info", duration = TOAST_DURATION_MS }) => {
      const id = nextIdRef.current++;

      setToasts((prev) => {
        const next = [...prev, { id, title, description, variant }];
        if (next.length > MAX_TOASTS) {
          const removed = next.slice(0, next.length - MAX_TOASTS);
          removed.forEach((item) => {
            const oldTimer = timersRef.current.get(item.id);
            if (oldTimer) {
              clearTimeout(oldTimer);
              timersRef.current.delete(item.id);
            }
          });
          return next.slice(-MAX_TOASTS);
        }
        return next;
      });

      const timerId = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, duration);

      timersRef.current.set(id, timerId);
      return id;
    },
    []
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const toast = useMemo(
    () => ({
      show,
      dismiss,
      success: (title, description) =>
        show({ title, description, variant: "success" }),
      error: (title, description) =>
        show({ title, description, variant: "error" }),
      info: (title, description) =>
        show({ title, description, variant: "info" }),
      join: (title, description) =>
        show({ title, description, variant: "join" }),
    }),
    [show, dismiss]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}

      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed top-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5"
      >
        {toasts.map((item) => {
          const style = VARIANT_STYLES[item.variant] || VARIANT_STYLES.info;
          const Icon = style.Icon;

          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 text-white shadow-2xl backdrop-blur-xl transition ${style.container}`}
            >
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${style.iconWrap}`}
              >
                <Icon size={16} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-snug text-white">
                  {item.title}
                </p>
                {item.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                    {item.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="shrink-0 cursor-pointer rounded-lg p-1 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
