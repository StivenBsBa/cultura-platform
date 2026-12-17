"use client";

import { Box, Chip, Typography } from "@mui/material";
import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";

export type ActiveFilterChip = {
  key: string;
  label: string;
  onRemove: () => void;
};

export function ActiveFiltersBar({
  chips,
  onClearAll,
  clearHref,
  clearLabel = "Limpiar filtros",
}: {
  chips: ActiveFilterChip[];
  onClearAll?: () => void;
  clearHref?: string;
  clearLabel?: string;
}) {
  if (!chips.length) return null;

  return (
    <Box
      aria-label="Filtros activos"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 0.85,
        pt: 1.25,
        borderTop: "1px solid #e6ece8",
      }}
    >
      <Box
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.5,
          color: "text.secondary",
          mr: 0.25,
        }}
      >
        <SlidersHorizontal size={14} aria-hidden="true" />
        <Typography variant="caption" sx={{ fontWeight: 700, color: "inherit" }}>
          Filtros activos ({chips.length}):
        </Typography>
      </Box>

      {chips.map((chip) => (
        <Chip
          key={chip.key}
          size="small"
          label={chip.label}
          onDelete={chip.onRemove}
          deleteIcon={<X size={13} aria-label={`Quitar filtro ${chip.label}`} />}
          sx={{
            height: 28,
            bgcolor: "#fff1e7",
            color: "#9a3f2c",
            border: "1px solid #edb89e",
            fontWeight: 700,
            fontSize: "0.8rem",
            "& .MuiChip-deleteIcon": {
              color: "#9a3f2c",
              "&:hover": { color: "#153c32" },
            },
          }}
        />
      ))}

      {clearHref ? (
        <Button
          component={NextLinkAdapter}
          href={clearHref}
          onClick={onClearAll}
          variant="ghost"
          aria-label={clearLabel}
          sx={{ ml: "auto", minHeight: 32, py: 0.25, px: 1.25, fontSize: "0.84rem" }}
        >
          {clearLabel}
        </Button>
      ) : (
        onClearAll && (
          <Button
            type="button"
            variant="ghost"
            onClick={onClearAll}
            sx={{ ml: "auto", minHeight: 32, py: 0.25, px: 1.25, fontSize: "0.84rem" }}
          >
            {clearLabel}
          </Button>
        )
      )}
    </Box>
  );
}
