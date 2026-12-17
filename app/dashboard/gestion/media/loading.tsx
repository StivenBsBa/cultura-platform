import { LinearProgress } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
export default function Loading() {
  return (
    <PageContainer component="main">
      <p role="status">Cargando imágenes…</p>
      <LinearProgress aria-label="Cargando imágenes" />
    </PageContainer>
  );
}
