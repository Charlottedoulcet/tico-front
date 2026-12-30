import React, { useState, useEffect, useCallback, useRef } from "react";
import { AuthContext } from "./authContext";
import * as authService from "../services/authService";

// Keys written by the old localStorage-based session. The session now lives in an
// HttpOnly cookie, so any leftover token or user data is removed, never read.
const clearLegacySession = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Set once login or logout changes the session, so the initial /me result is ignored.
  const sessionChanged = useRef(false);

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

  const login = useCallback(({ user: userData }) => {
    sessionChanged.current = true;
    clearLegacySession();
    setUser(userData);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    sessionChanged.current = true;
    try {
      await authService.logout();
    } catch {
      // The session is cleared locally even if the server call fails.
    } finally {
      clearLegacySession();
      setUser(null);
    }
  }, []);

  const hasRole = useCallback((role) => user?.roles?.includes(`ROLE_${role}`) ?? false, [user]);

  return <AuthContext.Provider value={{ user, loading, login, logout, hasRole }}>{children}</AuthContext.Provider>;
}
