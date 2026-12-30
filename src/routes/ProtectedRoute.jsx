import React from "react";
import { Navigate } from "react-router-dom";
import CircularProgress from "@mui/material/CircularProgress";
import { useAuth } from "../context/useAuth";

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <CircularProgress aria-label="Cargando" />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
