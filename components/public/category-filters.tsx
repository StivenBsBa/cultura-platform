"use client";

import { useCallback, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Box, Button, Paper } from "@mui/material";
import { SmartSearchBar } from "@/components/ui/smart-search-bar";
import { ActiveFiltersBar, type ActiveFilterChip } from "@/components/ui/active-filters-bar";

export type CategoryScope = "EVENT" | "PLACE" | "BOTH";

const SCOPE_LABELS: Record<CategoryScope, string> = {
  EVENT: "Eventos",
  PLACE: "Lugares",
  BOTH: "Eventos y lugares",
};

export function CategoryFilters({
  initialQuery,
  initialScope,
}: {
  initialQuery: string;
  initialScope?: CategoryScope;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<CategoryScope | undefined>(initialScope);
  const [isPending, startTransition] = useTransition();

  const updateUrl = useCallback(
    (nextQuery: string, nextScope?: CategoryScope) => {
      const next = new URLSearchParams(searchParams.toString());
      const normalized = nextQuery.trim();
      if (normalized) next.set("q", normalized);
      else next.delete("q");
      if (nextScope) next.set("scope", nextScope);
      else next.delete("scope");
      const target = next.toString();
      if (target !== searchParams.toString()) {
        startTransition(() =>
          router.replace(target ? `/categorias?${target}` : "/categorias", { scroll: false }),
        );
      }
    },
    [router, searchParams],
  );

  const handleSearchChange = useCallback(
    (nextQuery: string) => {
      setQuery(nextQuery);
      updateUrl(nextQuery, scope);
    },
    [scope, updateUrl],
  );

  function selectScope(nextScope?: CategoryScope) {
    setScope(nextScope);
    updateUrl(query, nextScope);
  }

  function clearAll() {
    setQuery("");
    setScope(undefined);
    startTransition(() => router.replace("/categorias", { scroll: false }));
  }

  const activeChips: ActiveFilterChip[] = [];
  if (scope) {
    activeChips.push({
      key: "scope",
      label: `Tipo: ${SCOPE_LABELS[scope]}`,
      onRemove: () => selectScope(undefined),
    });
  }

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.5, sm: 2 },
        mb: 2.5,
        borderRadius: 2,
        borderColor: "#d9e1dc",
        bgcolor: "var(--cultura-surface)",
        display: "grid",
        gap: 1.5,
      }}
    >
      <Box
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          updateUrl(query, scope);
        }}
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 1fr) auto" },
          gap: 1.25,
          alignItems: "center",
        }}
        role="search"
        aria-label="Buscar categorías"
      >
        <SmartSearchBar
          scope="categories"
          name="q"
          ariaLabel="Buscar categoría"
          placeholder="Ej. música, museos, patrimonio, conciertos…"
          initialValue={initialQuery}
          maxLength={80}
          onSearchChange={handleSearchChange}
        />
        <Button type="submit" variant="outlined" sx={{ minHeight: 44 }}>
          Buscar
        </Button>
      </Box>

      <Box
        component="nav"
        aria-label="Filtrar categorías por tipo"
        aria-busy={isPending}
        sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}
      >
        {(
          [
            [undefined, "Todas"],
            ["EVENT", "Eventos"],
            ["PLACE", "Lugares"],
            ["BOTH", "Eventos y lugares"],
          ] as const
        ).map(([value, label]) => (
          <Button
            key={label}
            type="button"
            onClick={() => selectScope(value)}
            variant={(!scope && !value) || scope === value ? "contained" : "outlined"}
            size="small"
            sx={{ minHeight: 38 }}
            aria-pressed={(!scope && !value) || scope === value}
          >
            {label}
          </Button>
        ))}
      </Box>

      <ActiveFiltersBar chips={activeChips} onClearAll={clearAll} clearLabel="Limpiar" />
    </Paper>
  );
}
