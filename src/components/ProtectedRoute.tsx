import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { BrandLoaderScreen } from "./BrandLoader";
import { useAuth } from "../context/AuthContext";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, loading, passwordRecovery } = useAuth();

  if (loading) {
    return <BrandLoaderScreen />;
  }

  if (passwordRecovery) return <Navigate to="/restablecer" replace />;
  if (!session) return <Navigate to="/ingresar" replace />;
  return children;
}
