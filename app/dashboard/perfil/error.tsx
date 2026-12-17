"use client";
import { DashboardError } from "@/components/dashboard/dashboard-error";

export default function ProfileError({ reset }: { reset: () => void }) {
  return <DashboardError message="No se pudo cargar tu perfil." reset={reset} />;
}
