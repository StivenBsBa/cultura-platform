"use client";
import { useCallback, useState, useTransition } from "react";
import { Box, Checkbox, FormControlLabel, MenuItem, Paper, TextField } from "@mui/material";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form-field";
import { SmartSearchBar } from "@/components/ui/smart-search-bar";
import { ActiveFiltersBar, type ActiveFilterChip } from "@/components/ui/active-filters-bar";

const PERIOD_LABELS: Record<string, string> = {
  upcoming: "Próximos",
  all: "Todos",
  past: "Finalizados",
  today: "Hoy",
  weekend: "Fin de semana",
  next_7_days: "7 días",
};

const SORT_LABELS: Record<string, string> = {
  upcoming: "Por fecha",
  newest: "Más recientes",
  price_asc: "Menor precio",
  price_desc: "Mayor precio",
};

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Borrador",
  PUBLISHED: "Publicado",
  ARCHIVED: "Archivado",
};

const MODALITY_LABELS: Record<string, string> = {
  IN_PERSON: "Presencial",
  VIRTUAL: "Virtual",
  HYBRID: "Híbrido",
};

export function EventFilters({
  params,
  path,
  managed,
  cities,
  categories,
}: {
  params: Record<string, string>;
  path: string;
  managed: boolean;
  cities: { id: string; name: string }[];
  categories: { name: string; slug: string }[];
}) {
  const router = useRouter();
  const defaultPeriod = managed ? "all" : "upcoming";
  const defaultSort = managed ? "newest" : "upcoming";
  const [period, setPeriod] = useState(params.period ?? defaultPeriod);
  const [category, setCategory] = useState(params.category ?? "");
  const [sort, setSort] = useState(params.sort ?? defaultSort);
  const [cityId, setCityId] = useState(params.cityId ?? "");
  const [modality, setModality] = useState(params.modality ?? "");
  const [status, setStatus] = useState(params.status ?? "");
  const [free, setFree] = useState(params.free === "true");
  const [dates, setDates] = useState<{ startsFrom: string; startsTo: string }>({
    startsFrom: params.startsFrom?.slice(0, 10) ?? params.date ?? "",
    startsTo: params.startsTo?.slice(0, 10) ?? params.date ?? "",
  });
  const [searchValue, setSearchValue] = useState(params.search ?? "");
  const [searchKey, setSearchKey] = useState(0);
  const [pending, start] = useTransition();

  const navigateWith = useCallback(
    (overrides: Record<string, string | null>) => {
      const next = new URLSearchParams(params);
      next.delete("page");
      next.delete("date");
      for (const [key, value] of Object.entries(overrides)) {
        const cleaned = value?.trim() ?? "";
        if (cleaned) next.set(key, cleaned);
        else next.delete(key);
      }
      if (next.has("cityId")) next.delete("city");
      if (next.has("startsFrom") || next.has("startsTo")) next.set("period", "all");
      const query = next.toString();
      start(() => router.replace(query ? `${path}?${query}` : path, { scroll: false }));
    },
    [params, path, router],
  );

  const handleSearchChange = useCallback(
    (nextSearch: string) => {
      setSearchValue(nextSearch);
      navigateWith({ search: nextSearch || null });
    },
    [navigateWith],
  );

  const handleSelectFilter = useCallback(
    (filterKey: string, filterValue: string) => {
      if (filterKey === "category") {
        setCategory(filterValue);
        navigateWith({ category: filterValue });
      } else if (filterKey === "cityId") {
        setCityId(filterValue);
        navigateWith({ cityId: filterValue });
      } else if (filterKey === "status" && managed) {
        setStatus(filterValue);
        navigateWith({ status: filterValue });
      }
    },
    [managed, navigateWith],
  );

  const activeChips: ActiveFilterChip[] = [];
  if (modality) {
    activeChips.push({
      key: "modality",
      label: `Modalidad: ${MODALITY_LABELS[modality] ?? modality}`,
      onRemove: () => {
        setModality("");
        navigateWith({ modality: null });
      },
    });
  }
  if (category) {
    const label = categories.find((c) => c.slug === category)?.name ?? category;
    activeChips.push({
      key: "category",
      label: `Categoría: ${label}`,
      onRemove: () => {
        setCategory("");
        navigateWith({ category: null });
      },
    });
  }
  if (cityId) {
    const label = cities.find((c) => c.id === cityId)?.name ?? "Ciudad";
    activeChips.push({
      key: "cityId",
      label: `Ciudad: ${label}`,
      onRemove: () => {
        setCityId("");
        navigateWith({ cityId: null });
      },
    });
  }
  if (period !== defaultPeriod && !dates.startsFrom && !dates.startsTo) {
    activeChips.push({
      key: "period",
      label: `Periodo: ${PERIOD_LABELS[period] ?? period}`,
      onRemove: () => {
        setPeriod(defaultPeriod);
        navigateWith({ period: null });
      },
    });
  }
  if (dates.startsFrom) {
    activeChips.push({
      key: "startsFrom",
      label: `Desde: ${dates.startsFrom}`,
      onRemove: () => {
        const nextDates = { ...dates, startsFrom: "" };
        setDates(nextDates);
        navigateWith({
          startsFrom: null,
          ...(nextDates.startsTo ? {} : { period: defaultPeriod }),
        });
      },
    });
  }
  if (dates.startsTo) {
    activeChips.push({
      key: "startsTo",
      label: `Hasta: ${dates.startsTo}`,
      onRemove: () => {
        const nextDates = { ...dates, startsTo: "" };
        setDates(nextDates);
        navigateWith({
          startsTo: null,
          ...(nextDates.startsFrom ? {} : { period: defaultPeriod }),
        });
      },
    });
  }
  if (free) {
    activeChips.push({
      key: "free",
      label: "Entrada libre",
      onRemove: () => {
        setFree(false);
        navigateWith({ free: null });
      },
    });
  }
  if (managed && status) {
    activeChips.push({
      key: "status",
      label: `Estado: ${STATUS_LABELS[status] ?? status}`,
      onRemove: () => {
        setStatus("");
        navigateWith({ status: null });
      },
    });
  }
  if (sort !== defaultSort) {
    activeChips.push({
      key: "sort",
      label: `Orden: ${SORT_LABELS[sort] ?? sort}`,
      onRemove: () => {
        setSort(defaultSort);
        navigateWith({ sort: null });
      },
    });
  }

  return (
    <Paper
      component="form"
      variant="outlined"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        const formSearch = String(new FormData(event.currentTarget).get("search") ?? "").trim();
        setSearchValue(formSearch);
        navigateWith({
          search: formSearch || null,
          period: period || null,
          category: category || null,
          sort: sort || null,
          cityId: cityId || null,
          status: managed ? status || null : null,
          startsFrom: dates.startsFrom || null,
          startsTo: dates.startsTo || null,
          free: free ? "true" : null,
        });
      }}
      sx={{
        p: { xs: 1.5, sm: 2 },
        mb: 2.5,
        borderRadius: 2,
        borderColor: "#d9e1dc",
        bgcolor: "var(--cultura-surface)",
        display: "grid",
        gap: 1.5,
        "& .MuiInputBase-root": { bgcolor: "background.paper", minWidth: 0, minHeight: 44 },
      }}
    >
      <SmartSearchBar
        key={searchKey}
        scope={managed ? "admin_events" : "events"}
        name="search"
        ariaLabel="Buscar eventos"
        placeholder="Busca por evento, categoría, lugar o ciudad (puedes escribir varias palabras)…"
        initialValue={searchValue}
        onSearchChange={handleSearchChange}
        onSelectFilter={handleSelectFilter}
      />

      <Box
        sx={{
          display: "grid",
          gap: 1.25,
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            sm: "repeat(2,minmax(0,1fr))",
            lg: "repeat(4,minmax(0,1fr))",
          },
        }}
      >
        <Select
          name="period"
          displayEmpty
          inputProps={{ "aria-label": "Periodo" }}
          value={period}
          onChange={(event) => {
            const nextPeriod = String(event.target.value);
            setPeriod(nextPeriod);
            setDates({ startsFrom: "", startsTo: "" });
            navigateWith({ period: nextPeriod, startsFrom: null, startsTo: null });
          }}
        >
          {Object.entries(PERIOD_LABELS).map(([key, text]) => (
            <MenuItem key={key} value={key}>
              {text}
            </MenuItem>
          ))}
        </Select>

        <Select
          name="category"
          displayEmpty
          inputProps={{ "aria-label": "Categoría del evento" }}
          value={category}
          onChange={(event) => {
            const nextVal = String(event.target.value);
            setCategory(nextVal);
            navigateWith({ category: nextVal || null });
          }}
        >
          <MenuItem value="">Todas las categorías</MenuItem>
          {categories.map((c) => (
            <MenuItem key={c.slug} value={c.slug}>
              {c.name}
            </MenuItem>
          ))}
        </Select>

        <Select
          name="cityId"
          displayEmpty
          inputProps={{ "aria-label": "Ciudad del lugar" }}
          value={cityId}
          onChange={(event) => {
            const nextVal = String(event.target.value);
            setCityId(nextVal);
            navigateWith({ cityId: nextVal || null });
          }}
        >
          <MenuItem value="">Todas las ciudades</MenuItem>
          {cities.map((c) => (
            <MenuItem key={c.id} value={c.id}>
              {c.name}
            </MenuItem>
          ))}
        </Select>

        <Select
          name="modality"
          displayEmpty
          inputProps={{ "aria-label": "Modalidad del evento" }}
          value={modality}
          onChange={(event) => {
            const nextVal = String(event.target.value);
            setModality(nextVal);
            navigateWith({ modality: nextVal || null });
          }}
        >
          <MenuItem value="">Todas las modalidades</MenuItem>
          {Object.entries(MODALITY_LABELS).map(([key, text]) => (
            <MenuItem key={key} value={key}>
              {text}
            </MenuItem>
          ))}
        </Select>

        <Select
          name="sort"
          displayEmpty
          inputProps={{ "aria-label": "Ordenar eventos" }}
          value={sort}
          onChange={(event) => {
            const nextVal = String(event.target.value);
            setSort(nextVal);
            navigateWith({ sort: nextVal });
          }}
        >
          {Object.entries(SORT_LABELS).map(([key, text]) => (
            <MenuItem key={key} value={key}>
              {text}
            </MenuItem>
          ))}
        </Select>

        {managed && (
          <Select
            name="status"
            displayEmpty
            inputProps={{ "aria-label": "Estado del evento" }}
            value={status}
            onChange={(event) => {
              const nextVal = String(event.target.value);
              setStatus(nextVal);
              navigateWith({ status: nextVal || null });
            }}
          >
            <MenuItem value="">Todos los estados</MenuItem>
            {Object.entries(STATUS_LABELS).map(([key, text]) => (
              <MenuItem key={key} value={key}>
                {text}
              </MenuItem>
            ))}
          </Select>
        )}

        {(["startsFrom", "startsTo"] as const).map((field, i) => (
          <TextField
            key={field}
            name={field}
            type="date"
            size="small"
            label={i ? "Hasta" : "Desde"}
            value={dates[field]}
            onChange={(e) => {
              const nextVal = e.target.value;
              const nextDates = { ...dates, [field]: nextVal };
              setDates(nextDates);
              if (nextVal) setPeriod("all");
              navigateWith({
                [field]: nextVal || null,
                ...(nextDates.startsFrom || nextDates.startsTo ? { period: "all" } : {}),
              });
            }}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        ))}

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.25,
            gridColumn: { xs: "auto", sm: "1 / -1", lg: managed ? "auto" : "span 2" },
            justifyContent: "space-between",
          }}
        >
          <FormControlLabel
            sx={{ m: 0 }}
            control={
              <Checkbox
                name="free"
                value="true"
                checked={free}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setFree(checked);
                  navigateWith({ free: checked ? "true" : null });
                }}
              />
            }
            label="Gratis"
          />
          <Button type="submit" variant="outline" loading={pending}>
            Filtrar
          </Button>
        </Box>
      </Box>

      <ActiveFiltersBar
        chips={
          activeChips.length
            ? activeChips
            : Object.keys(params).length > 0
              ? [
                  {
                    key: "search",
                    label: `Búsqueda: ${params.search ?? "activa"}`,
                    onRemove: () => handleSearchChange(""),
                  },
                ]
              : []
        }
        clearHref={path}
        onClearAll={() => {
          setPeriod(defaultPeriod);
          setCategory("");
          setSort(defaultSort);
          setCityId("");
          setStatus("");
          setFree(false);
          setDates({ startsFrom: "", startsTo: "" });
          setSearchValue("");
          setSearchKey((k) => k + 1);
        }}
      />
    </Paper>
  );
}
