import React from "react";
import { Navigate } from "react-router-dom";
import CircularProgress from "@mui/material/CircularProgress";
import { useAuth } from "../context/useAuth";

export default function RoleRoute({ children, role }) {
  const { hasRole, loading } = useAuth();

  if (loading) {
    return <CircularProgress aria-label="Cargando" />;
  }

  if (!hasRole(role)) {
    return <Navigate to="/my-tickets" replace />;
  }

  return children;
}
