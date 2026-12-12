import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../context/authState";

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

export default ProtectedRoute;
