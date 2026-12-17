"use client";
import { Alert } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { Button } from "@/components/ui/button";
export default function UsersError({ reset }: { reset: () => void }) {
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
        No se pudieron cargar las cuentas.
      </Alert>
    </PageContainer>
  );
}
