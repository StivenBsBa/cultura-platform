"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Box, Link as MuiLink } from "@mui/material";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";

export function UserSearch({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      const normalized = query.trim();
      if (normalized) next.set("q", normalized);
      else next.delete("q");
      next.delete("page");

      if (next.toString() !== searchParams.toString()) {
        startTransition(() => {
          router.replace(
            next.toString() ? `/dashboard/gestion/usuarios?${next}` : "/dashboard/gestion/usuarios",
          );
        });
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [query, router, searchParams]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams(searchParams.toString());
    const normalized = query.trim();
    if (normalized) next.set("q", normalized);
    else next.delete("q");
    next.delete("page");
    startTransition(() => {
      router.replace(
        next.toString() ? `/dashboard/gestion/usuarios?${next}` : "/dashboard/gestion/usuarios",
      );
    });
  }

  return (
    <Box
      component="form"
      onSubmit={submit}
      role="search"
      aria-busy={isPending}
      sx={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 1.5,
        p: 1.5,
        mb: 2,
        bgcolor: "background.paper",
        border: "1px solid #dde4df",
        borderRadius: 1.5,
      }}
    >
      <SearchInput
        name="q"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onClear={() => setQuery("")}
        maxLength={100}
        placeholder="Nombre o correo"
        aria-label="Buscar usuarios"
      />
      <Button type="submit">Buscar</Button>
      {initialQuery && (
        <MuiLink href="/dashboard/gestion/usuarios" underline="hover">
          Limpiar búsqueda
        </MuiLink>
      )}
    </Box>
  );
}
