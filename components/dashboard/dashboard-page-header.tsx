import type { ReactNode } from "react";
import { Box, Typography } from "@mui/material";

export function DashboardPageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Box
      component="header"
      sx={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: 2,
        flexWrap: "wrap",
        pb: 2.5,
        mb: 3,
        borderBottom: "1px solid #dde4df",
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography
          component="h1"
          sx={{
            m: 0,
            mb: 0.75,
            fontFamily: "Georgia, serif",
            fontWeight: 700,
            fontSize: "clamp(2rem,4vw,3rem)",
            lineHeight: 1,
            overflowWrap: "anywhere",
          }}
        >
          {title}
        </Typography>
        <Typography component="div" color="text.secondary" sx={{ maxWidth: 720 }}>
          {description}
        </Typography>
      </Box>
      {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
    </Box>
  );
}
