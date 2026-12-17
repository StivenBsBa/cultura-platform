import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";

export function ContentStatusChip({ status }: { status: string }) {
  const labels: Record<string, string> = {
    DRAFT: "Borrador",
    PUBLISHED: "Publicado",
    ARCHIVED: "Archivado",
  };
  return (
    <Chip
      label={labels[status] ?? status}
      size="small"
      color={status === "PUBLISHED" ? "secondary" : "default"}
      variant="outlined"
    />
  );
}

export function ActionGroup({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: 1,
        mt: 2.25,
      }}
    >
      {children}
    </Box>
  );
}
