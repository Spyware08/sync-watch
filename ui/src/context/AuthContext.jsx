import { useEffect, useState } from "react";
import { AUTH_TOKEN_STORAGE_KEY } from "../api/axios";
import {
  getMeApi,
  googleAuthApi,
  loginApi,
  registerApi,
} from "../api/authApi";
import { connectSocket, disconnectSocket } from "../api/socket";
import { AuthContext } from "./authState";

function getStoredToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function persistToken(token) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(getStoredToken);
  const [user, setUser] = useState(null);
  const [verifying, setVerifying] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    if (!token) return;

    let ignore = false;

    getMeApi()
      .then((response) => {
        if (!ignore) {
          setUser(response.data.user || null);
        }
      })
      .catch((err) => {
        if (
          !ignore &&
          (err.response?.status === 401 || err.response?.status === 404)
        ) {
          persistToken("");
          setToken("");
          setUser(null);
        }
      })
      .finally(() => {
        if (!ignore) {
          setVerifying(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [token]);

  useEffect(() => {
    if (user && token) {
      connectSocket(token);
    } else if (!verifying) {
      disconnectSocket();
    }
  }, [user, token, verifying]);

  const login = async ({ email, password }) => {
    const response = await loginApi({ email, password });
    const nextToken = response.data.token;
    const nextUser = response.data.user;
    persistToken(nextToken);
    setVerifying(false);
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  };

  const register = async ({ name, email, password }) => {
    const response = await registerApi({ name, email, password });
    const nextToken = response.data.token;
    const nextUser = response.data.user;
    persistToken(nextToken);
    setVerifying(false);
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  };

  const loginWithGoogle = async (accessToken) => {
    const response = await googleAuthApi(accessToken);
    const nextToken = response.data.token;
    const nextUser = response.data.user;
    persistToken(nextToken);
    setVerifying(false);
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  };

  const logout = () => {
    persistToken("");
    setVerifying(false);
    setToken("");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading: Boolean(token) && verifying,
        isAuthenticated: Boolean(user),
        login,
        register,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
