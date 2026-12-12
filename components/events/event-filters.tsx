"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Box, Checkbox, FormControlLabel, MenuItem, TextField } from "@mui/material";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/form-field";

type CategoryOption = {
  id: string;
  name: string;
  slug: string;
};

export function EventFilters({
  category,
  search,
  period,
  date,
  categories,
  free,
}: {
  category?: string;
  search?: string;
  period?: string;
  date?: string;
  categories?: CategoryOption[];
  free: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchValue, setSearchValue] = useState(search ?? "");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      const value = searchValue.trim();
      if (value) next.set("search", value);
      else next.delete("search");
      if (next.toString() !== searchParams.toString()) {
        startTransition(() => router.replace(next.toString() ? `/eventos?${next}` : "/eventos"));
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [router, searchParams, searchValue]);

  function applyParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    startTransition(() => router.replace(next.toString() ? `/eventos?${next}` : "/eventos"));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams(searchParams.toString());
    const value = searchValue.trim();
    if (value) next.set("search", value);
    else next.delete("search");
    startTransition(() => router.replace(next.toString() ? `/eventos?${next}` : "/eventos"));
  }

  return (
    <Box
      component="form"
      onSubmit={submit}
      aria-busy={isPending}
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "minmax(0, 1fr)",
          sm: "minmax(0, 1fr) minmax(160px, 220px)",
          md: "minmax(260px, 1fr) 180px 180px 220px auto",
        },
        alignItems: "center",
        gap: 1.25,
        mb: 4,
      }}
    >
      <SearchInput
        name="search"
        value={searchValue}
        onChange={(event) => setSearchValue(event.target.value)}
        placeholder="Buscar eventos"
        aria-label="Buscar eventos"
      />
      <Select
        name="period"
        value={period ?? ""}
        onChange={(event) => {
          const next = new URLSearchParams(searchParams.toString());
          if (event.target.value) next.set("period", event.target.value);
          else next.delete("period");
          next.delete("date");
          startTransition(() => router.replace(next.toString() ? `/eventos?${next}` : "/eventos"));
        }}
        displayEmpty
        inputProps={{ "aria-label": "Periodo" }}
      >
        <MenuItem value="">Próximos</MenuItem>
        <MenuItem value="all">Todos</MenuItem>
        <MenuItem value="past">Pasados</MenuItem>
        <MenuItem value="today">Hoy</MenuItem>
        <MenuItem value="weekend">Fin de semana</MenuItem>
        <MenuItem value="next_7_days">7 días</MenuItem>
      </Select>
      <TextField
        name="date"
        type="date"
        label="Fecha"
        value={date ?? ""}
        onChange={(event) => {
          const next = new URLSearchParams(searchParams.toString());
          if (event.target.value) {
            next.set("date", event.target.value);
            next.delete("period");
          } else {
            next.delete("date");
          }
          startTransition(() => router.replace(next.toString() ? `/eventos?${next}` : "/eventos"));
        }}
        size="small"
        sx={{ bgcolor: "background.paper" }}
        slotProps={{ htmlInput: { "aria-label": "Fecha del evento" } }}
      />
      <Select
        name="category"
        value={category ?? ""}
        onChange={(event) => applyParam("category", event.target.value)}
        aria-label="Categoría del evento"
      >
        <MenuItem value="">Todas las categorías</MenuItem>
        {categories?.map((item) => (
          <MenuItem key={item.id} value={item.slug}>
            {item.name}
          </MenuItem>
        ))}
      </Select>
      <Box
        sx={{
          gridColumn: { xs: "auto", sm: "1 / -1", md: "auto" },
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 1.5,
        }}
      >
        <FormControlLabel
          control={
            <Checkbox
              name="free"
              value="true"
              checked={free}
              onChange={(event) => applyParam("free", event.target.checked ? "true" : "")}
              color="secondary"
            />
          }
          label="Gratis"
          sx={{ m: 0 }}
        />
        <Button type="submit" startIcon={<SlidersHorizontal size={17} />}>
          Filtrar
        </Button>
      </Box>
    </Box>
  );
}
