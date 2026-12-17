"use client";
import { Alert } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { Button } from "@/components/ui/button";

export function DashboardError({ message, reset }: { message: string; reset: () => void }) {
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
        {message}
      </Alert>
    </PageContainer>
  );
}
