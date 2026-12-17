import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { BrandLoaderScreen } from "./BrandLoader";
import { useAuth } from "../context/AuthContext";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();

  if (loading) {
    return <BrandLoaderScreen />;
  }

  if (!session) return <Navigate to="/ingresar" replace />;
  return children;
}
