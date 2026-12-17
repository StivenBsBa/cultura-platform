"use client";
import { DashboardError } from "@/components/dashboard/dashboard-error";

export default function FavoritesError({ reset }: { reset: () => void }) {
  return <DashboardError message="No se pudieron cargar tus favoritos." reset={reset} />;
}
