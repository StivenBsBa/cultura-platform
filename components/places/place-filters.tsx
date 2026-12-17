"use client";
import { useCallback, useState, useTransition } from "react";
import { Box, MenuItem, Paper } from "@mui/material";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form-field";
import { SmartSearchBar } from "@/components/ui/smart-search-bar";
import { ActiveFiltersBar, type ActiveFilterChip } from "@/components/ui/active-filters-bar";
import {
  ACCESSIBILITY_LABELS,
  PLACE_ACCESSIBILITY_OPTIONS,
  PLACE_SERVICE_OPTIONS,
  SERVICE_LABELS,
} from "@/lib/content/place-attributes";
import { useRouter } from "next/navigation";

const states: Record<string, string> = {
  DRAFT: "Borrador",
  PUBLISHED: "Publicado",
  ARCHIVED: "Archivado",
};

const radii = [
  { value: "5000", label: "5 km" },
  { value: "10000", label: "10 km" },
  { value: "25000", label: "25 km" },
  { value: "50000", label: "50 km" },
];

const sortLabels: Record<string, string> = {
  newest: "Más recientes",
  name: "Nombre A–Z",
  distance: "Más cercanos",
};

export function PlaceFilters({
  path,
  params,
  cities,
  categories,
  managed = false,
}: {
  path: string;
  params: Record<string, string>;
  cities: { id: string; name: string }[];
  categories: { name: string; slug: string }[];
  managed?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const hasGeo = Boolean(params.lat && params.lng);
  const defaultSort = params.radius ? "distance" : "newest";

  const [searchValue, setSearchValue] = useState(params.search ?? "");
  const [searchKey, setSearchKey] = useState(0);
  const [category, setCategory] = useState(params.category ?? "");
  const [cityId, setCityId] = useState(params.cityId ?? "");
  const [accessibility, setAccessibility] = useState(params.accessibility ?? "");
  const [services, setServices] = useState(params.services ?? "");
  const [radius, setRadius] = useState(params.radius ?? "10000");
  const [status, setStatus] = useState(params.status ?? "");
  const [sort, setSort] = useState(params.sort ?? defaultSort);

  const cityOptions =
    cityId && !cities.some((c) => c.id === cityId)
      ? [{ id: cityId, name: "Ciudad seleccionada" }, ...cities]
      : cities;

  const navigateWith = useCallback(
    (overrides: Record<string, string | null>) => {
      const query = new URLSearchParams(params);
      query.delete("page");
      for (const [key, value] of Object.entries(overrides)) {
        const cleaned = value?.trim() ?? "";
        if (cleaned) query.set(key, cleaned);
        else query.delete(key);
      }
      if (query.has("cityId")) query.delete("city");
      const target = query.toString();
      start(() => router.replace(target ? `${path}?${target}` : path, { scroll: false }));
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
  if (accessibility) {
    activeChips.push({
      key: "accessibility",
      label: `Accesibilidad: ${ACCESSIBILITY_LABELS[accessibility] ?? accessibility}`,
      onRemove: () => {
        setAccessibility("");
        navigateWith({ accessibility: null });
      },
    });
  }
  if (services) {
    activeChips.push({
      key: "services",
      label: `Servicio: ${SERVICE_LABELS[services] ?? services}`,
      onRemove: () => {
        setServices("");
        navigateWith({ services: null });
      },
    });
  }
  if (cityId) {
    const label = cityOptions.find((c) => c.id === cityId)?.name ?? "Ciudad";
    activeChips.push({
      key: "cityId",
      label: `Ciudad: ${label}`,
      onRemove: () => {
        setCityId("");
        navigateWith({ cityId: null });
      },
    });
  }
  if (hasGeo) {
    const label =
      radii.find((r) => r.value === radius)?.label ?? `${Math.round(Number(radius) / 1000)} km`;
    activeChips.push({
      key: "geo",
      label: `Cercanía: ${label}`,
      onRemove: () => navigateWith({ lat: null, lng: null, radius: null, sort: "newest" }),
    });
  }
  if (managed && status) {
    activeChips.push({
      key: "status",
      label: `Estado: ${states[status] ?? status}`,
      onRemove: () => {
        setStatus("");
        navigateWith({ status: null });
      },
    });
  }
  if (sort !== defaultSort) {
    activeChips.push({
      key: "sort",
      label: `Orden: ${sortLabels[sort] ?? sort}`,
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
          category: category || null,
          cityId: cityId || null,
          ...(hasGeo ? { radius } : {}),
          ...(managed ? { status: status || null } : {}),
          sort: sort || null,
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
        "& .MuiInputBase-root": { minWidth: 0, minHeight: 44, bgcolor: "background.paper" },
      }}
    >
      <SmartSearchBar
        key={searchKey}
        scope={managed ? "admin_places" : "places"}
        name="search"
        initialValue={searchValue}
        placeholder="Busca por lugar, dirección, categoría o ciudad…"
        ariaLabel="Buscar lugares"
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
            lg: managed || hasGeo ? "repeat(4,minmax(0,1fr)) auto" : "repeat(3,minmax(0,1fr)) auto",
          },
          alignItems: "center",
        }}
      >
        <Select
          name="category"
          displayEmpty
          value={category}
          onChange={(event) => {
            const nextVal = String(event.target.value);
            setCategory(nextVal);
            navigateWith({ category: nextVal || null });
          }}
          inputProps={{ "aria-label": "Categoría del lugar" }}
        >
          <MenuItem value="">Todas las categorías</MenuItem>
          {categories.map((item) => (
            <MenuItem key={item.slug} value={item.slug}>
              {item.name}
            </MenuItem>
          ))}
        </Select>

        <Select
          name="cityId"
          displayEmpty
          value={cityId}
          onChange={(event) => {
            const nextVal = String(event.target.value);
            setCityId(nextVal);
            navigateWith({ cityId: nextVal || null });
          }}
          inputProps={{ "aria-label": "Ciudad del lugar" }}
        >
          <MenuItem value="">Todas las ciudades</MenuItem>
          {cityOptions.map((city) => (
            <MenuItem key={city.id} value={city.id}>
              {city.name}
            </MenuItem>
          ))}
        </Select>

        {hasGeo && (
          <Select
            name="radius"
            value={radius}
            onChange={(event) => {
              const nextVal = String(event.target.value);
              setRadius(nextVal);
              navigateWith({ radius: nextVal });
            }}
            inputProps={{ "aria-label": "Radio de búsqueda" }}
          >
            {radii.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                Radio: {option.label}
              </MenuItem>
            ))}
          </Select>
        )}

        {managed && (
          <Select
            name="status"
            displayEmpty
            value={status}
            onChange={(event) => {
              const nextVal = String(event.target.value);
              setStatus(nextVal);
              navigateWith({ status: nextVal || null });
            }}
            inputProps={{ "aria-label": "Estado del lugar" }}
          >
            <MenuItem value="">Todos los estados</MenuItem>
            {Object.entries(states).map(([key, name]) => (
              <MenuItem key={key} value={key}>
                {name}
              </MenuItem>
            ))}
          </Select>
        )}

        {!managed && (
          <>
            <Select
              name="accessibility"
              displayEmpty
              value={accessibility}
              onChange={(event) => {
                const nextVal = String(event.target.value);
                setAccessibility(nextVal);
                navigateWith({ accessibility: nextVal || null });
              }}
              inputProps={{ "aria-label": "Accesibilidad del lugar" }}
            >
              <MenuItem value="">Toda accesibilidad</MenuItem>
              {PLACE_ACCESSIBILITY_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>

            <Select
              name="services"
              displayEmpty
              value={services}
              onChange={(event) => {
                const nextVal = String(event.target.value);
                setServices(nextVal);
                navigateWith({ services: nextVal || null });
              }}
              inputProps={{ "aria-label": "Servicios del lugar" }}
            >
              <MenuItem value="">Todos los servicios</MenuItem>
              {PLACE_SERVICE_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
          </>
        )}

        <Select
          name="sort"
          value={sort}
          onChange={(event) => {
            const nextVal = String(event.target.value);
            setSort(nextVal);
            navigateWith({ sort: nextVal });
          }}
          inputProps={{ "aria-label": "Ordenar lugares" }}
        >
          <MenuItem value="newest">Más recientes</MenuItem>
          <MenuItem value="name">Nombre A–Z</MenuItem>
          {hasGeo && <MenuItem value="distance">Más cercanos</MenuItem>}
        </Select>

        <Button type="submit" variant="outline" loading={pending}>
          Buscar
        </Button>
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
          setSearchValue("");
          setCategory("");
          setCityId("");
          setRadius("10000");
          setStatus("");
          setSort("newest");
          setSearchKey((k) => k + 1);
        }}
      />
    </Paper>
  );
}
