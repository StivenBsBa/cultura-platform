"use client";
import { useCallback, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Box, Paper } from "@mui/material";
import { Button } from "@/components/ui/button";
import { FormField, Select } from "@/components/ui/form-field";
import { SmartSearchBar } from "@/components/ui/smart-search-bar";
import { ActiveFiltersBar, type ActiveFilterChip } from "@/components/ui/active-filters-bar";

const path = "/dashboard/gestion/usuarios";

const ROLE_LABELS: Record<string, string> = {
  USER: "Usuario",
  CREATOR: "Creador",
};

const SORT_LABELS: Record<string, string> = {
  newest: "Más recientes",
  oldest: "Más antiguos",
  name: "Nombre A–Z",
};

export function UserSearch({ q, role, sort }: { q: string; role: string; sort: string }) {
  const [text, setText] = useState(q);
  const [currentRole, setCurrentRole] = useState(role);
  const [currentSort, setCurrentSort] = useState(sort);
  const [searchKey, setSearchKey] = useState(0);
  const [busy, start] = useTransition();
  const router = useRouter();

  const navigateWith = useCallback(
    (nextQ: string, nextRole: string, nextSort: string) => {
      const params = new URLSearchParams();
      if (nextQ.trim()) params.set("q", nextQ.trim());
      if (nextRole) params.set("role", nextRole);
      if (nextSort && nextSort !== "newest") params.set("sort", nextSort);
      const query = params.toString();
      start(() => router.replace(query ? `${path}?${query}` : path, { scroll: false }));
    },
    [router],
  );

  const handleSearchChange = useCallback(
    (nextQ: string) => {
      setText(nextQ);
      navigateWith(nextQ, currentRole, currentSort);
    },
    [currentRole, currentSort, navigateWith],
  );

  const handleSelectFilter = useCallback(
    (filterKey: string, filterValue: string) => {
      if (filterKey === "role") {
        setCurrentRole(filterValue);
        navigateWith(text, filterValue, currentSort);
      }
    },
    [currentSort, navigateWith, text],
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formQ = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    setText(formQ);
    navigateWith(formQ, currentRole, currentSort);
  }

  const activeChips: ActiveFilterChip[] = [];
  if (currentRole) {
    activeChips.push({
      key: "role",
      label: `Rol: ${ROLE_LABELS[currentRole] ?? currentRole}`,
      onRemove: () => {
        setCurrentRole("");
        navigateWith(text, "", currentSort);
      },
    });
  }
  if (currentSort !== "newest") {
    activeChips.push({
      key: "sort",
      label: `Orden: ${SORT_LABELS[currentSort] ?? currentSort}`,
      onRemove: () => {
        setCurrentSort("newest");
        navigateWith(text, currentRole, "newest");
      },
    });
  }
  if (!activeChips.length && text.trim()) {
    activeChips.push({
      key: "q",
      label: `Búsqueda: ${text.trim()}`,
      onRemove: () => handleSearchChange(""),
    });
  }

  return (
    <Paper
      component="form"
      role="search"
      aria-busy={busy}
      onSubmit={submit}
      sx={{
        display: "grid",
        gap: 1.5,
        p: { xs: 1.5, sm: 2 },
        mb: 2,
        minWidth: 0,
        maxWidth: "100%",
        boxSizing: "border-box",
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "var(--cultura-surface)",
        "& label": { minWidth: 0 },
        "& .MuiInputBase-root": { minHeight: 44, minWidth: 0, bgcolor: "background.paper" },
      }}
    >
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            sm: "repeat(2,minmax(0,1fr))",
            lg: "minmax(0,2fr) minmax(140px,1fr) minmax(165px,1fr) auto",
          },
          alignItems: "end",
          gap: 1.5,
        }}
      >
        <FormField label="Nombre, correo u organización" htmlFor="search-users">
          <SmartSearchBar
            key={searchKey}
            scope="admin_users"
            id="search-users"
            name="q"
            initialValue={text}
            maxLength={254}
            placeholder="Buscar una cuenta por nombre, correo o ciudad…"
            ariaLabel="Buscar usuarios"
            onSearchChange={handleSearchChange}
            onSelectFilter={handleSelectFilter}
          />
        </FormField>
        <FormField label="Rol" htmlFor="users-role">
          <Select
            native
            id="users-role"
            name="role"
            value={currentRole}
            onChange={(e) => {
              const nextRole = String(e.target.value);
              setCurrentRole(nextRole);
              navigateWith(text, nextRole, currentSort);
            }}
          >
            <option value="">Todos</option>
            <option value="USER">Usuario</option>
            <option value="CREATOR">Creador</option>
          </Select>
        </FormField>
        <FormField label="Orden" htmlFor="users-order">
          <Select
            native
            id="users-order"
            name="sort"
            value={currentSort}
            onChange={(e) => {
              const nextSort = String(e.target.value);
              setCurrentSort(nextSort);
              navigateWith(text, currentRole, nextSort);
            }}
          >
            <option value="newest">Más recientes</option>
            <option value="oldest">Más antiguos</option>
            <option value="name">Nombre A–Z</option>
          </Select>
        </FormField>
        <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
          <Button type="submit" variant="outline" loading={busy}>
            Buscar
          </Button>
        </Box>
      </Box>

      <ActiveFiltersBar
        chips={activeChips}
        clearHref={path}
        clearLabel="Limpiar búsqueda"
        onClearAll={() => {
          setText("");
          setCurrentRole("");
          setCurrentSort("newest");
          setSearchKey((k) => k + 1);
        }}
      />
    </Paper>
  );
}
