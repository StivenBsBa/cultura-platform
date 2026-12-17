import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export const metadata: Metadata = {
  title: "Mi cuenta",
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireUser("/dashboard");
  return <DashboardShell role={actor.role}>{children}</DashboardShell>;
}
