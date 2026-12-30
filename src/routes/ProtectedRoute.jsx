import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import CircularProgress from "@mui/material/CircularProgress";
import { useAuth } from "../context/useAuth";

const ADMIN_ONLY_PATHS = ["/all-tickets", "/assigned", "/users", "/labels"];

// Returns where to go after login: the requested internal path if the role allows it, else the role default.
// Shared by LoginForm and LoginPage; kept here next to the code that sets `state.from`.
// eslint-disable-next-line react-refresh/only-export-components
export const getPostLoginPath = (from, isAdmin) => {
  const fallback = isAdmin ? "/all-tickets" : "/my-tickets";
  if (typeof from !== "string" || !/^\/(?![/\\])/.test(from)) return fallback;
  // Routes match case-insensitively and ignore trailing slashes, so compare the same way.
  const pathname = from.split(/[?#]/)[0].toLowerCase().replace(/\/+$/, "");
  if (pathname === "/login") return fallback;
  if (!isAdmin && ADMIN_ONLY_PATHS.includes(pathname)) return fallback;
  return from;
};

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <CircularProgress aria-label="Cargando" />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return children;
}
