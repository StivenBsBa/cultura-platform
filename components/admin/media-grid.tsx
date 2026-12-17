"use client";
import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Chip, Paper, Typography } from "@mui/material";
import { Upload } from "lucide-react";
import type { LibraryItem, LibraryQuery } from "@/types/media-library";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import { ImageUploader } from "./image-uploader";
import { MediaDeleteButton } from "./media-delete-button";
import { ActionGroup } from "@/components/ui/entity-card";
import { DetailModal } from "@/components/ui/detail-modal";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form-field";
import { SmartSearchBar } from "@/components/ui/smart-search-bar";
import { ActiveFiltersBar, type ActiveFilterChip } from "@/components/ui/active-filters-bar";

const path = "/dashboard/gestion/media";
const date = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" });
function count(item: LibraryItem) {
  return Object.values(item.usage).reduce((sum, n) => sum + n, 0);
}
function FilterBar({ query, admin }: { query: LibraryQuery; admin: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [expanded, setExpanded] = useState(false);
  const [q, setQ] = useState(query.q);
  const [owner, setOwner] = useState(query.owner);
  const [usage, setUsage] = useState(query.usage);
  const [type, setType] = useState(query.type);
  const [sort, setSort] = useState(query.sort);
  const [from, setFrom] = useState(query.from);
  const [to, setTo] = useState(query.to);
  const [missing, setMissing] = useState(Boolean(query.missing));

  const navigateWith = useCallback(
    (
      overrides: Partial<{
        q: string;
        owner: string;
        usage: string;
        type: string;
        sort: string;
        from: string;
        to: string;
        missing: boolean;
      }>,
    ) => {
      const next = {
        q,
        owner,
        usage,
        type,
        sort,
        from,
        to,
        missing,
        ...overrides,
      };
      const params = new URLSearchParams();
      if (next.q.trim()) params.set("q", next.q.trim());
      if (admin && next.owner.trim()) params.set("owner", next.owner.trim());
      if (next.usage) params.set("usage", next.usage);
      if (next.type) params.set("type", next.type);
      if (next.from) params.set("from", next.from);
      if (next.to) params.set("to", next.to);
      if (next.missing) params.set("missing", "1");
      if (next.sort && next.sort !== "newest") params.set("sort", next.sort);
      const qs = params.toString();
      start(() => router.replace(qs ? `${path}?${qs}` : path, { scroll: false }));
    },
    [admin, from, missing, owner, q, router, sort, to, type, usage],
  );

  const handleSearchChange = useCallback(
    (nextQ: string) => {
      setQ(nextQ);
      navigateWith({ q: nextQ });
    },
    [navigateWith],
  );

  const handleSelectFilter = useCallback(
    (filterKey: string, filterValue: string) => {
      if (filterKey === "type") {
        setType(filterValue as LibraryQuery["type"]);
        navigateWith({ type: filterValue });
      }
    },
    [navigateWith],
  );

  const active = [owner, usage, type, from, to, missing, sort !== "newest"].filter(Boolean).length;

  const activeChips: ActiveFilterChip[] = [];
  if (admin && owner) {
    activeChips.push({
      key: "owner",
      label: `Propietario: ${owner}`,
      onRemove: () => {
        setOwner("");
        navigateWith({ owner: "" });
      },
    });
  }
  if (usage) {
    activeChips.push({
      key: "usage",
      label: usage === "used" ? "En uso" : "Sin referencias",
      onRemove: () => {
        setUsage("");
        navigateWith({ usage: "" });
      },
    });
  }
  if (type) {
    activeChips.push({
      key: "type",
      label: `Formato: ${type.toUpperCase()}`,
      onRemove: () => {
        setType("");
        navigateWith({ type: "" });
      },
    });
  }
  if (from) {
    activeChips.push({
      key: "from",
      label: `Desde: ${from}`,
      onRemove: () => {
        setFrom("");
        navigateWith({ from: "" });
      },
    });
  }
  if (to) {
    activeChips.push({
      key: "to",
      label: `Hasta: ${to}`,
      onRemove: () => {
        setTo("");
        navigateWith({ to: "" });
      },
    });
  }
  if (missing) {
    activeChips.push({
      key: "missing",
      label: "Sin descripción",
      onRemove: () => {
        setMissing(false);
        navigateWith({ missing: false });
      },
    });
  }
  if (sort !== "newest") {
    activeChips.push({
      key: "sort",
      label: sort === "oldest" ? "Orden: Más antiguas" : "Orden: Mayor tamaño",
      onRemove: () => {
        setSort("newest");
        navigateWith({ sort: "newest" });
      },
    });
  }

  return (
    <Paper
      component="form"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        const formQ = String(new FormData(event.currentTarget).get("q") ?? "").trim();
        setQ(formQ);
        navigateWith({ q: formQ });
      }}
      sx={{
        p: 2,
        mb: 3,
        borderRadius: 2,
        border: "1px solid #d9e1dc",
        bgcolor: "var(--cultura-surface)",
        display: "grid",
        gap: 1.5,
        "& label": { fontWeight: 600, fontSize: 14 },
        "& input:not([type=checkbox]):not([type=search]), & select": {
          display: "block",
          mt: 0.5,
          p: 1,
          width: "100%",
          height: 42,
          border: "1px solid #91a69e",
          borderRadius: 1,
          color: "inherit",
          background: "white",
          font: "inherit",
          fontWeight: 400,
          minWidth: 0,
        },
      }}
    >
      <SmartSearchBar
        scope="admin_media"
        name="q"
        initialValue={query.q}
        maxLength={180}
        placeholder="Buscar imágenes por descripción o archivo…"
        ariaLabel="Buscar imágenes"
        onSearchChange={handleSearchChange}
        onSelectFilter={handleSelectFilter}
      />

      <Box
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 165px),1fr))",
          alignItems: "end",
        }}
      >
        <Button
          type="button"
          variant="outline"
          aria-expanded={expanded}
          aria-controls="advanced-media"
          sx={{ display: { sm: "none" } }}
          onClick={() => setExpanded(!expanded)}
        >
          Filtros avanzados{active ? " (" + active + ")" : ""}
        </Button>
        <Box
          id="advanced-media"
          sx={{ display: { xs: expanded ? "contents" : "none", sm: "contents" } }}
        >
          {admin && (
            <label>
              Propietario
              <input
                name="owner"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                onBlur={() => navigateWith({ owner })}
                placeholder="Nombre o correo"
                maxLength={254}
              />
            </label>
          )}
          <label>
            Uso
            <select
              name="usage"
              value={usage}
              onChange={(e) => {
                const nextVal = e.target.value as LibraryQuery["usage"];
                setUsage(nextVal);
                navigateWith({ usage: nextVal });
              }}
            >
              <option value="">Todas</option>
              <option value="used">En uso</option>
              <option value="free">Sin referencias</option>
            </select>
          </label>
          <label>
            Formato
            <select
              name="type"
              value={type}
              onChange={(e) => {
                const nextVal = e.target.value as LibraryQuery["type"];
                setType(nextVal);
                navigateWith({ type: nextVal });
              }}
            >
              <option value="">Todos</option>
              <option value="jpeg">JPG</option>
              <option value="png">PNG</option>
              <option value="webp">WebP</option>
            </select>
          </label>
          <label>
            Orden
            <select
              name="sort"
              value={sort}
              onChange={(e) => {
                const nextVal = e.target.value as LibraryQuery["sort"];
                setSort(nextVal);
                navigateWith({ sort: nextVal });
              }}
            >
              <option value="newest">Más recientes</option>
              <option value="oldest">Más antiguas</option>
              <option value="largest">Mayor tamaño</option>
            </select>
          </label>
          <label>
            Desde
            <input
              name="from"
              type="date"
              value={from}
              onChange={(e) => {
                const nextVal = e.target.value;
                setFrom(nextVal);
                navigateWith({ from: nextVal });
              }}
            />
          </label>
          <label>
            Hasta
            <input
              name="to"
              type="date"
              value={to}
              onChange={(e) => {
                const nextVal = e.target.value;
                setTo(nextVal);
                navigateWith({ to: nextVal });
              }}
            />
          </label>
          <label style={{ alignSelf: "center" }}>
            <input
              type="checkbox"
              name="missing"
              value="1"
              checked={missing}
              onChange={(e) => {
                const nextVal = e.target.checked;
                setMissing(nextVal);
                navigateWith({ missing: nextVal });
              }}
            />{" "}
            Sin descripción
          </label>
        </Box>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
          <Button type="submit" variant="outline" loading={pending}>
            Aplicar filtros
          </Button>
          {(q || active > 0) && (
            <Button component="a" href={path} variant="ghost">
              Limpiar
            </Button>
          )}
        </Box>
      </Box>

      <ActiveFiltersBar chips={activeChips} clearHref={path} clearLabel="Limpiar" />
    </Paper>
  );
}
type Props = {
  items: LibraryItem[];
  admin: boolean;
  page: number;
  pageSize: number;
  total: number;
  query: LibraryQuery;
};
export function MediaGrid({ items, admin, page, pageSize, total, query }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<LibraryItem | null>(null);
  const [upload, setUpload] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [alt, setAlt] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const pages = Math.ceil(total / pageSize);
  function link(n: number) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v) params.set(k, String(v));
    params.set("page", String(n));
    return path + "?" + params;
  }
  function close() {
    setUpload(false);
    setSelected(null);
    setEditing(false);
    setError("");
  }
  function done(text: string) {
    close();
    setMessage(text);
    router.refresh();
  }
  async function save() {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const result = await fetch("/api/v1/admin/media/" + selected.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alt }),
      });
      if (!result.ok) throw Error();
      done("Descripción actualizada.");
    } catch {
      setError("No se pudo actualizar la descripción. Comprueba el archivo e inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <DashboardPageHeader
        title={admin ? "Biblioteca de imágenes" : "Mis imágenes"}
        description={
          admin
            ? "Consulta las imágenes de todas las cuentas y sus referencias."
            : "Gestiona tus imágenes para reutilizarlas en eventos y lugares."
        }
        action={
          <Button startIcon={<Upload size={18} />} onClick={() => setUpload(true)}>
            Subir imagen
          </Button>
        }
      />
      {upload && (
        <DetailModal
          title="Subir imagen"
          size="sm"
          onClose={() => {
            if (!busy) close();
          }}
        >
          <ImageUploader
            kind="CATEGORY"
            onUploading={setBusy}
            onUploaded={() =>
              done("Imagen registrada. Puedes encontrarla entre las más recientes.")
            }
          />
        </DetailModal>
      )}
      <FilterBar query={query} admin={admin} />
      {message && (
        <Alert severity="success" onClose={() => setMessage("")}>
          {message}
        </Alert>
      )}
      {query.from && query.to && query.from > query.to ? (
        <Alert severity="error">La fecha inicial debe ser anterior o igual a la final.</Alert>
      ) : !total ? (
        <EmptyState>
          No hay imágenes para esta selección. Prueba a limpiar los filtros o sube una imagen.
        </EmptyState>
      ) : (
        <>
          <Typography role="status" sx={{ mb: 1.5, fontWeight: 600 }}>
            Resultados ({total})
          </Typography>
          <Box
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,215px),1fr))",
            }}
          >
            {items.map((item) => (
              <Paper
                component="button"
                type="button"
                key={item.id}
                onClick={() => setSelected(item)}
                sx={{
                  p: 0,
                  textAlign: "left",
                  font: "inherit",
                  overflow: "hidden",
                  cursor: "pointer",
                  border: "1px solid #d6e1dc",
                  "&:hover": { borderColor: "primary.main" },
                  "&:focus-visible": { outline: "3px solid #a64225", outlineOffset: 3 },
                }}
              >
                {item.deletionState === "ACTIVE" && (
                  <Box
                    component="img"
                    loading="lazy"
                    decoding="async"
                    src={"/api/v1/uploads/object?id=" + item.id + "&preview=1"}
                    alt={item.alt || "Imagen sin descripción"}
                    sx={{
                      display: "block",
                      width: "100%",
                      aspectRatio: "3/2",
                      objectFit: "cover",
                      bgcolor: "#e8eeeb",
                    }}
                  />
                )}
                <Box component="span" sx={{ display: "grid", gap: 0.75, p: 1.5 }}>
                  <Typography component="span" noWrap sx={{ fontWeight: 700 }}>
                    {item.alt || "Sin descripción"}
                  </Typography>
                  {admin && (
                    <Typography component="span" noWrap variant="body2">
                      {item.owner.name}
                    </Typography>
                  )}
                  <Box
                    component="span"
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1,
                      flexWrap: "wrap",
                    }}
                  >
                    <Chip
                      component="span"
                      size="small"
                      color={count(item) ? "primary" : "default"}
                      label={
                        item.deletionState === "DELETING"
                          ? "Eliminando"
                          : count(item)
                            ? "En uso · " + count(item)
                            : "Sin uso"
                      }
                    />
                    <Typography variant="caption">
                      {date.format(new Date(item.createdAt))}
                    </Typography>
                  </Box>
                </Box>
              </Paper>
            ))}
          </Box>
          {pages > 1 && (
            <Box
              component="nav"
              aria-label="Páginas de imágenes"
              sx={{
                display: "flex",
                flexWrap: "wrap",
                gap: 2,
                alignItems: "center",
                justifyContent: "center",
                mt: 3,
              }}
            >
              {page > 1 && (
                <Button component="a" href={link(page - 1)} variant="outline">
                  Anterior
                </Button>
              )}
              <span>
                Página {page} de {pages}
              </span>
              {page < pages && (
                <Button component="a" href={link(page + 1)} variant="outline">
                  Siguiente
                </Button>
              )}
            </Box>
          )}
        </>
      )}
      {selected && (
        <DetailModal
          title="Detalle de imagen"
          onClose={() => {
            if (!busy) close();
          }}
          contentSx={{ display: "grid", gap: 1.5, overflowWrap: "anywhere" }}
        >
          {selected.deletionState === "ACTIVE" && (
            <Box
              component="img"
              src={selected.url}
              alt={selected.alt || "Sin descripción"}
              sx={{ width: "100%", maxHeight: "36vh", objectFit: "contain", bgcolor: "#f4f5f3" }}
            />
          )}
          <Typography sx={{ fontWeight: 700 }}>{selected.alt || "Sin descripción"}</Typography>
          <Typography variant="body2">
            {selected.filename}
            <br />
            {[
              selected.mimeType?.split("/")[1]?.toUpperCase(),
              selected.width && selected.height
                ? selected.width + " × " + selected.height + " px"
                : null,
              selected.size ? Math.ceil(selected.size / 1024) + " KB" : null,
              date.format(new Date(selected.createdAt)),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Typography>
          {admin && (
            <Typography variant="body2">
              Propietario: {selected.owner.name} · {selected.owner.email}
            </Typography>
          )}
          {count(selected) > 0 ? (
            <Alert severity="info">
              Retira las referencias antes de eliminar esta imagen. Portadas de eventos (
              {selected.usage.eventCovers}), lugares ({selected.usage.placeCovers}), contenido de
              eventos ({selected.usage.eventContent}), lugares ({selected.usage.placeContent}) y
              avatares ({selected.usage.avatars}).
            </Alert>
          ) : (
            <Typography>Sin referencias</Typography>
          )}
          {count(selected) > 0 && <ReferenceList id={selected.id} />}
          {selected.deletionState === "DELETING" && (
            <Alert severity="warning">
              Eliminación pendiente. Si se interrumpió, vuelve a intentarlo después de un minuto.
            </Alert>
          )}
          {editing && (
            <label>
              Descripción alternativa
              <Textarea
                autoFocus
                rows={3}
                maxLength={180}
                value={alt}
                disabled={busy}
                onChange={(event) => setAlt(event.target.value)}
              />
            </label>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          <ActionGroup>
            {editing ? (
              <>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setEditing(false);
                    setError("");
                  }}
                >
                  Cancelar
                </Button>
                <Button loading={busy} onClick={save}>
                  Guardar
                </Button>
              </>
            ) : (
              <>
                {selected.deletionState === "ACTIVE" && (
                  <>
                    <Button
                      component="a"
                      variant="outline"
                      target="_blank"
                      rel="noreferrer"
                      href={selected.url}
                    >
                      Ver archivo
                    </Button>
                    <Button
                      disabled={busy}
                      onClick={() => {
                        setAlt(selected.alt ?? "");
                        setEditing(true);
                      }}
                    >
                      Editar descripción
                    </Button>
                  </>
                )}
                {!count(selected) && (
                  <MediaDeleteButton
                    id={selected.id}
                    busy={busy}
                    onBusy={setBusy}
                    onDeleted={() => done("Imagen eliminada.")}
                  />
                )}
              </>
            )}
          </ActionGroup>
        </DetailModal>
      )}
    </>
  );
}

function ReferenceList({ id }: { id: string }) {
  const [rows, setRows] = useState<{ kind: string; name: string; id: string }[]>([]);
  const [pending, setPending] = useState(false);
  const [more, setMore] = useState(true);
  const [error, setError] = useState(false);
  async function load() {
    setPending(true);
    setError(false);
    try {
      const response = await fetch("/api/v1/admin/media/" + id + "?offset=" + rows.length);
      if (!response.ok) throw Error();
      const { data } = await response.json();
      setRows([...rows, ...data.items]);
      setMore(data.more);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <div>
      {rows.length > 0 && (
        <ul>
          {rows.map((row) => (
            <li key={row.kind + row.id}>
              {row.kind} · {row.name}
            </li>
          ))}
        </ul>
      )}
      {error && <Alert severity="error">No se pudieron consultar las referencias.</Alert>}
      {more ? (
        <Button variant="outline" loading={pending} onClick={load}>
          {rows.length ? "Ver más" : "Ver referencias"}
        </Button>
      ) : (
        !rows.length && <p>No hay detalles disponibles para tu cuenta.</p>
      )}
    </div>
  );
}
