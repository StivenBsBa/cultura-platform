"use client";
import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Pencil, Trash2, Plus } from "lucide-react";
import {
  Alert,
  Box,
  Chip,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import { DetailModal } from "@/components/ui/detail-modal";
import { ActionGroup } from "@/components/ui/entity-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SmartSearchBar } from "@/components/ui/smart-search-bar";
import { ActiveFiltersBar, type ActiveFilterChip } from "@/components/ui/active-filters-bar";
import { searchMatchesAll } from "@/lib/utils/search";
import { categorySchema } from "@/lib/validations/category.schema";
import { slugify } from "@/lib/utils/slug";
import type { SearchSuggestion } from "@/types/search";

type Category = {
  id: string;
  name: string;
  description: string;
  scope: "EVENT" | "PLACE" | "BOTH";
  slug: string;
  createdAt: string | Date;
  _count: { events: number; places: number };
};
const scopes = [
  { value: "EVENT", label: "Evento" },
  { value: "PLACE", label: "Lugar" },
  { value: "BOTH", label: "Ambos" },
] as const;

const scopeLabel = (scope: Category["scope"]) => scopes.find((item) => item.value === scope)?.label;
type Mode = "edit" | "view" | "delete";
const endpoint = "/api/v1/admin/categories";

export function CategoryManager({ initial }: { initial: Category[] }) {
  const [items, setItems] = useState(initial);
  const [draft, setDraft] = useState<Category | null>(null);
  const [mode, setMode] = useState<Mode>("view");
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("");
  const [usage, setUsage] = useState<"" | "used" | "unused">("");
  const [searchKey, setSearchKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const localSuggestions = useMemo<SearchSuggestion[]>(
    () =>
      items.map((item) => ({
        id: `cat-${item.id}`,
        label: item.name,
        subtitle: item.description ? item.description.slice(0, 64) : scopeLabel(item.scope),
        kind: "category",
        value: item.name,
      })),
    [items],
  );

  const handleSearchChange = useCallback((nextQuery: string) => {
    setQuery(nextQuery);
  }, []);

  const filtered = items.filter((item) => {
    const isUsed = Boolean(item._count.events || item._count.places);
    const matchesUsage = !usage || (usage === "used" ? isUsed : !isUsed);
    return (
      (!scope || item.scope === scope) &&
      matchesUsage &&
      searchMatchesAll([item.name, item.description, item.slug], query)
    );
  });
  function open(item: Category, action: Mode) {
    setDraft(item);
    setMode(action);
    setError("");
    setNotice("");
  }
  function close() {
    if (!busy) setDraft(null);
  }
  function clear() {
    setQuery("");
    setScope("");
    setUsage("");
    setSearchKey((k) => k + 1);
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || busy) return;
    const deleting = mode === "delete";
    const parsed = categorySchema.safeParse({
      name: draft.name,
      description: draft.description,
      scope: draft.scope,
    });
    if (!deleting && !parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        draft.id ? endpoint + "/" + draft.id : endpoint,
        deleting
          ? { method: "DELETE" }
          : {
              method: draft.id ? "PATCH" : "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(parsed.data),
            },
      );
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 409)
          setError(
            deleting || result?.error?.message === "Category is in use"
              ? "Hay contenido asociado. Mantén el tipo de uso o desvincula el contenido primero."
              : "Ya existe una categoría con ese enlace. Elige otro nombre.",
          );
        else if (response.status === 403) setError("No tienes permiso para gestionar categorías.");
        else if (response.status === 404)
          setError("Esta categoría ya no existe. Recarga la página.");
        else setError("No se pudo completar la operación. Revisa los datos e inténtalo de nuevo.");
        return;
      }
      if (deleting) {
        setItems((current) => current.filter((item) => item.id !== draft.id));
        setNotice("Categoría eliminada.");
      } else {
        const saved: Category = result.data;
        setItems((current) =>
          [...current.filter((item) => item.id !== saved.id), saved].sort((a, b) =>
            a.name.localeCompare(b.name, "es"),
          ),
        );
        clear();
        setNotice(draft.id ? "Categoría actualizada." : "Categoría creada.");
      }
      setDraft(null);
    } catch {
      setError("No se pudo conectar con el servidor. Vuelve a intentarlo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <DashboardPageHeader
        title="Categorías"
        description="Organiza las temáticas de eventos y lugares."
        action={
          <Button
            startIcon={<Plus size={18} />}
            onClick={() =>
              open(
                {
                  id: "",
                  name: "",
                  slug: "",
                  description: "",
                  scope: "BOTH",
                  createdAt: "",
                  _count: { events: 0, places: 0 },
                },
                "edit",
              )
            }
          >
            Nueva categoría
          </Button>
        }
      />
      <Paper
        variant="outlined"
        role="search"
        aria-label="Filtrar categorías"
        sx={{
          p: { xs: 1.5, sm: 2 },
          mb: 2,
          borderRadius: 2,
          borderColor: "#d9e1dc",
          bgcolor: "var(--cultura-surface)",
          display: "grid",
          gap: 1.5,
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "minmax(0,1fr) 160px 180px" },
            gap: 1.5,
            alignItems: "center",
          }}
        >
          <SmartSearchBar
            key={searchKey}
            scope="categories"
            ariaLabel="Buscar categorías"
            placeholder="Buscar categorías por nombre o descripción…"
            initialValue={query}
            debounceMs={0}
            localSuggestions={localSuggestions}
            onSearchChange={handleSearchChange}
          />
          <TextField
            select
            size="small"
            label="Tipo de uso"
            value={scope || "ALL"}
            onChange={(e) => setScope(e.target.value === "ALL" ? "" : e.target.value)}
            sx={{ "& .MuiInputBase-root": { bgcolor: "background.paper", minHeight: 44 } }}
          >
            <MenuItem value="ALL">Todos</MenuItem>
            {scopes.map((s) => (
              <MenuItem key={s.value} value={s.value}>
                {s.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Publicaciones"
            value={usage || "ALL"}
            onChange={(e) =>
              setUsage(e.target.value === "ALL" ? "" : (e.target.value as "used" | "unused"))
            }
            sx={{ "& .MuiInputBase-root": { bgcolor: "background.paper", minHeight: 44 } }}
          >
            <MenuItem value="ALL">Todas</MenuItem>
            <MenuItem value="used">Con publicaciones</MenuItem>
            <MenuItem value="unused">Sin publicaciones</MenuItem>
          </TextField>
        </Box>
        <ActiveFiltersBar
          chips={
            [
              ...(scope
                ? [
                    {
                      key: "scope",
                      label: `Tipo: ${scopeLabel(scope as Category["scope"])}`,
                      onRemove: () => setScope(""),
                    },
                  ]
                : []),
              ...(usage
                ? [
                    {
                      key: "usage",
                      label: usage === "used" ? "Con publicaciones" : "Sin publicaciones",
                      onRemove: () => setUsage(""),
                    },
                  ]
                : []),
            ] satisfies ActiveFilterChip[]
          }
          onClearAll={clear}
          clearLabel="Limpiar"
        />
      </Paper>
      {notice && (
        <Alert role="status" sx={{ mb: 2 }}>
          {notice}
        </Alert>
      )}
      <Typography role="status" variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {filtered.length} de {items.length} categorías
      </Typography>
      {!filtered.length ? (
        <EmptyState>
          {items.length
            ? "No hay coincidencias. Prueba otro nombre o filtro."
            : "Aún no hay categorías."}
        </EmptyState>
      ) : (
        <TableContainer
          component={Paper}
          variant="outlined"
          sx={{ borderRadius: 2, borderColor: "var(--cultura-border)", overflowX: "auto" }}
        >
          <Table aria-label="Tabla de categorías" sx={{ minWidth: 640 }}>
            <TableHead>
              <TableRow
                sx={{
                  bgcolor: "#f4f7f5",
                  "& th": {
                    fontWeight: 800,
                    fontSize: "0.78rem",
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "var(--cultura-forest)",
                    borderBottom: "1px solid var(--cultura-border)",
                    py: 1.5,
                  },
                }}
              >
                <TableCell>Categoría</TableCell>
                <TableCell sx={{ width: 112 }}>Tipo</TableCell>
                <TableCell align="right" sx={{ width: 100 }}>
                  Eventos
                </TableCell>
                <TableCell align="right" sx={{ width: 100 }}>
                  Lugares
                </TableCell>
                <TableCell align="right" sx={{ width: 210 }}>
                  Acciones
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((item) => {
                const used = Boolean(item._count.events || item._count.places);
                return (
                  <TableRow
                    key={item.id}
                    hover
                    sx={{
                      "& td": {
                        borderBottom: "1px solid #edf0ed",
                        py: 1.5,
                        verticalAlign: "middle",
                      },
                      "&:last-child td": { borderBottom: 0 },
                    }}
                  >
                    <TableCell sx={{ minWidth: 220, overflowWrap: "anywhere" }}>
                      <Typography component="div" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                        <Box
                          component="button"
                          type="button"
                          onClick={() => open(item, "view")}
                          sx={{
                            border: 0,
                            p: 0,
                            background: "none",
                            color: "var(--cultura-forest)",
                            font: "inherit",
                            fontWeight: 700,
                            cursor: "pointer",
                            textAlign: "left",
                            overflowWrap: "anywhere",
                            "&:hover": { textDecoration: "underline" },
                          }}
                        >
                          {item.name}
                        </Box>
                      </Typography>
                      {item.description && (
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{
                            mt: 0.35,
                            display: "-webkit-box",
                            overflow: "hidden",
                            WebkitBoxOrient: "vertical",
                            WebkitLineClamp: 2,
                          }}
                        >
                          {item.description}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color="secondary"
                        variant="outlined"
                        label={scopeLabel(item.scope)}
                      />
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        fontVariantNumeric: "tabular-nums",
                        fontWeight: item._count.events > 0 ? 700 : 500,
                        color: item._count.events > 0 ? "var(--cultura-forest)" : "text.secondary",
                      }}
                    >
                      {item._count.events}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        fontVariantNumeric: "tabular-nums",
                        fontWeight: item._count.places > 0 ? 700 : 500,
                        color: item._count.places > 0 ? "var(--cultura-forest)" : "text.secondary",
                      }}
                    >
                      {item._count.places}
                    </TableCell>
                    <TableCell align="right">
                      <Box
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "flex-end",
                          gap: 1,
                        }}
                      >
                        <Button
                          aria-label={"Editar " + item.name}
                          startIcon={<Pencil size={15} />}
                          variant="outline"
                          onClick={() => open(item, "edit")}
                        >
                          Editar
                        </Button>
                        {used ? (
                          <Chip
                            size="small"
                            label="En uso"
                            sx={{
                              bgcolor: "#edf3ef",
                              color: "var(--cultura-forest)",
                              fontWeight: 700,
                            }}
                          />
                        ) : (
                          <Button
                            aria-label={"Eliminar " + item.name}
                            variant="ghost"
                            sx={{ color: "error.main" }}
                            startIcon={<Trash2 size={15} />}
                            onClick={() => open(item, "delete")}
                          >
                            Eliminar
                          </Button>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {draft && (
        <DetailModal
          size="sm"
          title={
            mode === "view"
              ? "Categoría"
              : mode === "delete"
                ? "Eliminar categoría"
                : draft.id
                  ? "Editar categoría"
                  : "Nueva categoría"
          }
          onClose={close}
          contentSx={{ overflowWrap: "anywhere" }}
        >
          {mode === "view" ? (
            <>
              <Box
                component="dl"
                sx={{
                  display: "grid",
                  gridTemplateColumns: "auto minmax(0,1fr)",
                  gap: 1.25,
                  "& dd": { m: 0 },
                }}
              >
                <dt>Nombre</dt>
                <dd>{draft.name}</dd>
                <dt>Descripción</dt>
                <dd>{draft.description || "—"}</dd>
                <dt>Tipo</dt>
                <dd>
                  <Chip label={scopeLabel(draft.scope)} size="small" color="secondary" />
                </dd>
                <dt>Slug</dt>
                <dd>{draft.slug}</dd>
                <dt>Usos</dt>
                <dd>{draft._count.events + draft._count.places}</dd>
                <dt>Creación</dt>
                <dd>
                  {new Intl.DateTimeFormat("es-CO", {
                    dateStyle: "long",
                    timeZone: "America/Bogota",
                  }).format(new Date(draft.createdAt))}
                </dd>
              </Box>

              <ActionGroup>
                <Button component={Link} href={"/categorias/" + draft.slug} variant="outline">
                  Ver relacionados
                </Button>
                <Button onClick={() => setMode("edit")}>Editar</Button>
              </ActionGroup>
            </>
          ) : (
            <Box
              component="form"
              onSubmit={submit}
              aria-busy={busy}
              sx={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 2, pt: 1 }}
            >
              {mode === "delete" ? (
                <Typography>¿Eliminar «{draft.name}»? Esta acción no se puede deshacer.</Typography>
              ) : (
                <>
                  <TextField
                    autoFocus
                    required
                    disabled={busy}
                    label="Nombre"
                    value={draft.name}
                    slotProps={{ htmlInput: { maxLength: 80 } }}
                    helperText={"Enlace: /categorias/" + slugify(draft.name)}
                    onChange={(e) => {
                      setDraft({ ...draft, name: e.target.value });
                      setError("");
                    }}
                  />
                  <TextField
                    multiline
                    rows={3}
                    label="Descripción"
                    disabled={busy}
                    value={draft.description}
                    slotProps={{ htmlInput: { maxLength: 500 } }}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  />
                  <TextField
                    select
                    label="Tipo de uso"
                    disabled={busy}
                    value={draft.scope}
                    onChange={(e) =>
                      setDraft({ ...draft, scope: e.target.value as Category["scope"] })
                    }
                  >
                    {scopes.map((s) => (
                      <MenuItem
                        key={s.value}
                        value={s.value}
                        disabled={
                          (s.value === "EVENT" && draft._count.places > 0) ||
                          (s.value === "PLACE" && draft._count.events > 0)
                        }
                      >
                        {s.label}
                      </MenuItem>
                    ))}
                  </TextField>
                </>
              )}
              {error && <Alert severity="error">{error}</Alert>}
              <ActionGroup>
                <Button type="button" variant="outline" disabled={busy} onClick={close}>
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  variant={mode === "delete" ? "destructive" : "primary"}
                  loading={busy}
                >
                  {mode === "delete" ? "Sí, eliminar" : "Guardar"}
                </Button>
              </ActionGroup>
            </Box>
          )}
        </DetailModal>
      )}
    </>
  );
}
