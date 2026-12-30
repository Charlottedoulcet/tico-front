import React, { useState, useEffect, useCallback, useRef } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Snackbar from "@mui/material/Snackbar";
import { AuthContext } from "./authContext";
import * as authService from "../services/authService";
import { resetCsrfToken } from "../services/api";

// Keys written by the old localStorage-based session. The session now lives in an
// HttpOnly cookie, so any leftover token or user data is removed, never read.
// Best effort: a browser that blocks storage must not stop the session from working.
const clearLegacySession = () => {
  try {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  } catch {
    // Storage is unavailable, so there is nothing to clean up.
  }
};

// Name of the channel that tells the other tabs about a logout.
// Messages are only a status: "logout" (started) or "logout-failed" (server did not confirm). No user data.
const LOGOUT_CHANNEL = "logout";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Set once login or logout changes the session, so the initial /me result is ignored.
  const sessionChanged = useRef(false);
  // True while the server may still consider the session open after a failed logout.
  const [logoutFailed, setLogoutFailed] = useState(false);

  useEffect(() => {
    clearLegacySession();
    authService
      .fetchCurrentUser()
      .then((currentUser) => {
        if (!sessionChanged.current) setUser(currentUser);
      })
      .catch(() => {
        // No valid session (401) or the server is unreachable: treat as signed out.
        if (!sessionChanged.current) setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // The channel is created in the effect and read from logout() through this ref.
  const channelRef = useRef(null);

  useEffect(() => {
    // Best effort: a browser without BroadcastChannel keeps working without cross-tab sync.
    if (typeof BroadcastChannel === "undefined") return undefined;
    let channel;
    try {
      channel = new BroadcastChannel(LOGOUT_CHANNEL);
    } catch {
      return undefined;
    }
    // A signal from another tab only clears the local user: no server call, no re-broadcast.
    channel.onmessage = (event) => {
      sessionChanged.current = true;
      // Cancel writes waiting for /csrf and ignore late answers of the old session.
      resetCsrfToken();
      setLogoutFailed(event.data === "logout-failed");
      setUser(null);
    };
    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      channel.close();
    };
  }, []);

  const login = useCallback(({ user: userData }) => {
    sessionChanged.current = true;
    clearLegacySession();
    setLogoutFailed(false);
    setUser(userData);
    setLoading(false);
  }, []);

  // Best effort: the other tabs will notice on their next request if this fails.
  const broadcast = useCallback((message) => {
    try {
      channelRef.current?.postMessage(message);
    } catch {
      // Nothing to do: cross-tab sync is optional.
    }
  }, []);

  const logout = useCallback(async () => {
    sessionChanged.current = true;
    // Tell the other tabs before the server ends the session, so a request of theirs that gets a 401
    // meanwhile is not taken for an expired session. A failure is announced separately.
    broadcast("logout");
    try {
      await authService.logout();
      setLogoutFailed(false);
    } catch {
      // The user is still cleared locally, but they are told the server session may be open.
      setLogoutFailed(true);
      broadcast("logout-failed");
    } finally {
      clearLegacySession();
      setUser(null);
    }
  }, [broadcast]);

  const retryLogout = useCallback(async () => {
    try {
      await authService.logout();
      setLogoutFailed(false);
    } catch {
      // Keep the warning visible: the server session has not been confirmed as closed.
    }
  }, []);

  const hasRole = useCallback((role) => user?.roles?.includes(`ROLE_${role}`) ?? false, [user]);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasRole }}>
      {children}
      <Snackbar open={logoutFailed} anchorOrigin={{ vertical: "top", horizontal: "center" }}>
        <Alert
          severity="warning"
          onClose={() => setLogoutFailed(false)}
          action={
            <Button color="inherit" size="small" onClick={retryLogout}>
              Reintentar
            </Button>
          }
        >
          No se pudo cerrar la sesión en el servidor. Es posible que siga activa. Reinténtelo antes de dejar este equipo.
        </Alert>
      </Snackbar>
    </AuthContext.Provider>
  );
}
