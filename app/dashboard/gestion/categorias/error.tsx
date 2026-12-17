"use client";
import { DashboardError } from "@/components/dashboard/dashboard-error";

export default function ManagedCategoriesError({ reset }: { reset: () => void }) {
  return <DashboardError message="No se pudieron cargar las categorías." reset={reset} />;
}
