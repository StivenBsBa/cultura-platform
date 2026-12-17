"use client";
import { DashboardError } from "@/components/dashboard/dashboard-error";

export default function ManagedEventsError({ reset }: { reset: () => void }) {
  return <DashboardError message="No se pudieron cargar los eventos." reset={reset} />;
}
