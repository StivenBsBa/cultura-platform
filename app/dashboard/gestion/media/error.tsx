"use client";
import { Alert } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { Button } from "@/components/ui/button";
export default function MediaError({ reset }: { reset: () => void }) {
  return (
    <PageContainer component="main">
      <Alert
        severity="error"
        action={
          <Button variant="outline" onClick={reset}>
            Reintentar
          </Button>
        }
      >
        No se pudieron cargar las imágenes.
      </Alert>
    </PageContainer>
  );
}
