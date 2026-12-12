import { requireAdmin } from "@/lib/auth/guards";
import { mediaRepository } from "@/lib/repositories/media.repository";
import { MediaGrid } from "@/components/admin/media-grid";
import { Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";

export default async function ManagedMediaPage() {
  await requireAdmin();
  const media = await mediaRepository.list();

  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title="Biblioteca de imágenes"
        description="Sube imágenes y añade descripciones para que más personas puedan entender su contenido."
      />
      <MediaGrid
        key={media.map((item) => item.id).join(":")}
        initial={media.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() }))}
      />
    </PageContainer>
  );
}
