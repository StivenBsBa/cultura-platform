import { Box, Paper, Typography } from "@mui/material";
import type { ReactNode } from "react";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";
type SummaryCard = { label: string; value: number; href: string; icon?: ReactNode };
export function SummaryCards({ cards }: { cards: SummaryCard[] }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(auto-fit,minmax(220px,1fr))" },
        gap: 2,
        mb: 3,
      }}
    >
      {cards.map((card) => (
        <Paper
          component={NextLinkAdapter}
          href={card.href}
          key={card.label}
          variant="outlined"
          sx={{
            p: 2.25,
            minHeight: 128,
            borderRadius: 1.5,
            gridTemplateColumns: "1fr auto",
            alignItems: "center",
            display: "grid",
            gap: 1,
            textDecoration: "none",
            color: "inherit",
            "&:hover": { borderColor: "primary.main", boxShadow: 1 },
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
            {card.icon && (
              <Box
                aria-hidden="true"
                sx={{
                  width: 36,
                  height: 36,
                  display: "grid",
                  placeItems: "center",
                  flex: "0 0 36px",
                  borderRadius: 1,
                  bgcolor: "#edf4ef",
                  color: "secondary.main",
                }}
              >
                {card.icon}
              </Box>
            )}
            <Typography sx={{ fontWeight: 750 }}>{card.label}</Typography>
          </Box>
          <Typography
            component="strong"
            variant="h4"
            sx={{ fontWeight: 700, gridRow: "1 / 3", gridColumn: 2, color: "secondary.main" }}
          >
            {card.value}
          </Typography>
          <Typography variant="body2" color="primary.main">
            Ver sección →
          </Typography>
        </Paper>
      ))}
    </Box>
  );
}
