import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { BrandLoaderScreen } from "./BrandLoader";
import { useAuth } from "../context/AuthContext";

export function PatientRoute({ children }: { children: ReactNode }) {
  const { profile, loading, profileLoading } = useAuth();

  if (loading || (!profile && profileLoading)) {
    return <BrandLoaderScreen />;
  }

  if (profile?.role !== "paciente") return <Navigate to="/" replace />;
  return children;
}
