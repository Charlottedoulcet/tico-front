import React, { useState, useEffect, useCallback } from "react";
import { AuthContext } from "./authContext";
import * as authService from "../services/authService";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    authService
      .fetchCurrentUser()
      .then((currentUser) => {
        if (!cancelled) setUser(currentUser);
      })
      .catch(() => {
        // No valid session (401) or the server is unreachable: treat as signed out.
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(({ user: userData }) => {
    setUser(userData);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // The session is cleared locally even if the server call fails.
    } finally {
      setUser(null);
    }
  }, []);

  const hasRole = useCallback((role) => user?.roles?.includes(`ROLE_${role}`) ?? false, [user]);

  return <AuthContext.Provider value={{ user, loading, login, logout, hasRole }}>{children}</AuthContext.Provider>;
}
