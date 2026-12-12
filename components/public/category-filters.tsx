"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Box, Button, TextField } from "@mui/material";

export type CategoryScope = "EVENT" | "PLACE" | "BOTH";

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

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      const normalized = query.trim();
      if (normalized) next.set("q", normalized);
      else next.delete("q");

      const current = searchParams.toString();
      const target = next.toString();
      if (target !== current) {
        startTransition(() => router.replace(target ? `/categorias?${target}` : "/categorias"));
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [query, router, searchParams]);

  function applySearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams(searchParams.toString());
    const normalized = query.trim();
    if (normalized) next.set("q", normalized);
    else next.delete("q");
    startTransition(() => router.replace(next.toString() ? `/categorias?${next}` : "/categorias"));
  }

  function selectScope(nextScope?: CategoryScope) {
    setScope(nextScope);
    const next = new URLSearchParams(searchParams.toString());
    if (nextScope) next.set("scope", nextScope);
    else next.delete("scope");
    startTransition(() => router.replace(next.toString() ? `/categorias?${next}` : "/categorias"));
  }

  return (
    <>
      <Box
        component="form"
        onSubmit={applySearch}
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 1fr) auto" },
          gap: 1.5,
          mb: 2.5,
        }}
        role="search"
        aria-label="Buscar categorías"
      >
        <TextField
          name="q"
          label="Buscar categoría"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ej. música…"
          size="small"
          fullWidth
          slotProps={{ htmlInput: { maxLength: 80, autoComplete: "off" } }}
        />
        <Button type="submit" variant="contained" sx={{ minHeight: { xs: 44, sm: 40 } }}>
          Buscar
        </Button>
      </Box>

      <Box
        component="nav"
        aria-label="Filtrar categorías por tipo"
        aria-busy={isPending}
        sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 2.5 }}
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
            aria-pressed={(!scope && !value) || scope === value}
          >
            {label}
          </Button>
        ))}
      </Box>
    </>
  );
}
