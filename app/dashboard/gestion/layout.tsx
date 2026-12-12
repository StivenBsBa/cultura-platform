import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageContainer } from "@/components/ui/page-container";

export default function ManagementLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageContainer component="nav" aria-label="Gestión" sx={{ pt: 2 }}>
        <Link
          href="/dashboard"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            minHeight: 44,
            color: "#205948",
            fontWeight: 700,
          }}
        >
          <ArrowLeft size={18} aria-hidden /> Volver a mi cuenta
        </Link>
      </PageContainer>
      {children}
    </>
  );
}
