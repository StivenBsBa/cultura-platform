"use client";
import { useEffect, useSyncExternalStore, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";
import { useUnsavedChanges } from "./use-unsaved-changes";
import { eventInputToIso, formatEventInput } from "@/lib/utils/event-time";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { ImageUploader } from "@/components/admin/image-uploader";
import { RichTextRenderer } from "@/components/editor/rich-text-renderer";
import { draftKey, readDraft, writeDraft } from "./content-draft";
import { mediaObjectUrl, richTextForStorage } from "@/lib/content/rich-text-media";
import { type LocationResult } from "@/components/public/location-autocomplete";
import { EventFormFields } from "@/components/admin/event-form-fields";
import { PlaceFormFields } from "@/components/admin/place-form-fields";
import { MultiSelect } from "@/components/ui/multi-select";
import { Input, Select, Textarea } from "@/components/ui/form-field";
import { Button } from "@/components/ui/button";
import { Alert, Box, Chip, MenuItem, Typography } from "@mui/material";
import { ActionGroup } from "@/components/ui/entity-card";
import { Modal } from "@/components/ui/modal";
type Props = {
  actorId: string;
  version?: string;
  kind: "event" | "place";
  places?: Array<{ id: string; name: string }>;
  categories?: Array<{ id: string; name: string }>;
  panelPath?: string;
  canPublishDirect?: boolean;
  canDraft: boolean;
  cities?: Array<{ id: string; name: string }>;
  initial?: {
    id: string;
    name: string;
    slug: string;
    summary?: string | null;
    content?: object | null;
    coverMediaId?: string | null;
    coverUrl?: string | null;
    categoryIds: string[];
    status: "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "REJECTED" | "ARCHIVED";
    price?: string;
    capacity?: number | null;
    placeId?: string;
    occurrences?: Array<{ id?: string; startsAt: string; endsAt: string; timezone: string }>;
    address?: string;
    cityId?: string;
    latitude?: number;
    longitude?: number;
  };
};

const emptyContent = { type: "doc", content: [{ type: "paragraph" }] };
type OccurrenceDraft = { id?: string; startsAt: string; endsAt: string; timezone: string };
const emptyOccurrence = (): OccurrenceDraft => ({
  startsAt: "",
  endsAt: "",
  timezone: "America/Bogota",
});

const subscribe = () => () => {};
export function ContentForm(props: Props) {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const storageKey = draftKey(props.actorId, props.kind, props.initial?.id);
  if (!ready) return <p role="status">Preparando el formulario…</p>;
  return <DraftChoice key={storageKey} storageKey={storageKey} {...props} />;
}

type Draft = ReturnType<typeof readDraft>;
function DraftChoice({ storageKey, ...props }: Props & { storageKey: string }) {
  const [draft, setDraft] = useState(() => readDraft(storageKey));
  const [recover, setRecover] = useState(false);
  if (draft && !recover) {
    return (
      <Box
        component="section"
        sx={{ p: 3, my: 3, bgcolor: "background.paper", borderRadius: 2, overflowWrap: "anywhere" }}
      >
        <Typography component="h2" variant="h5">
          Hay cambios sin guardar
        </Typography>
        <p>
          {draft.name || "Sin nombre"} · Copia de esta pestaña del{" "}
          {new Date(draft.savedAt).toLocaleString("es-CO")}
        </p>
        {props.version !== draft.version && (
          <p role="alert">
            La publicación cambió en el servidor. Revisa la copia antes de guardar.
          </p>
        )}
        <p>Al recuperar la copia, revisa el estado de publicación antes de guardar.</p>
        <ActionGroup>
          <Button type="button" onClick={() => setRecover(true)}>
            Recuperar cambios
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              writeDraft(storageKey, null);
              setDraft(null);
            }}
          >
            Descartar copia
          </Button>
        </ActionGroup>
      </Box>
    );
  }
  return <ContentEditor {...props} storageKey={storageKey} recovered={draft} />;
}

function ContentEditor({
  storageKey,
  recovered,
  version,
  kind,
  places = [],
  categories = [],
  panelPath = "/dashboard",
  canPublishDirect = false,
  canDraft,
  cities = [],
  initial,
}: Props & { storageKey: string; recovered: Draft }) {
  const [editorKey, setEditorKey] = useState(0);
  const defaults = editorKey === 0 && recovered ? recovered : initial;
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const addressRef = useRef(defaults?.address ?? "");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [content, setContent] = useState<object>(defaults?.content ?? emptyContent);
  const [coverMediaId, setCoverMediaId] = useState<string | null | undefined>(
    defaults?.coverMediaId,
  );
  const [coverUrl, setCoverUrl] = useState(
    recovered
      ? recovered.coverMediaId
        ? mediaObjectUrl(recovered.coverMediaId)
        : ""
      : (initial?.coverUrl ?? ""),
  );
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(
    defaults?.categoryIds ?? [],
  );
  const [preview, setPreview] = useState<FormData | null>(null);
  const [revision, setRevision] = useState(recovered ? 1 : 0);
  const dirty = revision > 0;
  const markDirty = () => setRevision((value) => value + 1);
  const [copyFailed, setCopyFailed] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [editorUploading, setEditorUploading] = useState(false);
  const uploading = coverUploading || editorUploading;
  useUnsavedChanges(dirty || uploading);
  const [status, setStatus] = useState<string>(
    initial?.status ?? (canDraft ? "DRAFT" : "PENDING_REVIEW"),
  );
  const [length, setLength] = useState(defaults?.summary?.length ?? 0);
  const [occurrences, setOccurrences] = useState<OccurrenceDraft[]>(
    defaults?.occurrences?.length ? defaults.occurrences : [emptyOccurrence()],
  );
  const [uploaderKey, setUploaderKey] = useState(0);
  const [address, setAddress] = useState(defaults?.address ?? "");
  const [cityId, setCityId] = useState(defaults?.cityId ?? "");
  const [latitude, setLatitude] = useState<number | undefined>(defaults?.latitude);
  const [longitude, setLongitude] = useState<number | undefined>(defaults?.longitude);
  useEffect(() => {
    if (!revision || !formRef.current) return;
    const fields = new FormData(formRef.current);
    const value = (key: string) => String(fields.get(key) ?? "");
    const saved = writeDraft(storageKey, {
      version,
      savedAt: Date.now(),
      name: value("name"),
      slug: value("slug"),
      summary: value("summary"),
      placeId: value("placeId"),
      price: value("price"),
      capacity: value("capacity"),
      content,
      coverMediaId,
      categoryIds: selectedCategoryIds,
      occurrences,
      address,
      cityId,
      latitude,
      longitude,
    });
    setCopyFailed(!saved);
  }, [
    revision,
    version,
    storageKey,
    content,
    coverMediaId,
    selectedCategoryIds,
    occurrences,
    address,
    cityId,
    latitude,
    longitude,
  ]);
  function applyLocation(result: LocationResult) {
    if (result.address) {
      addressRef.current = result.address;
      setAddress(result.address);
    }
    if (result.cityId) setCityId(result.cityId);
    if (result.latitude !== undefined && result.longitude !== undefined) {
      setLatitude(result.latitude);
      setLongitude(result.longitude);
    }
  }
  async function updateCoordinates(lat: number, lng: number) {
    setLatitude(Number.isFinite(lat) ? lat : undefined);
    setLongitude(Number.isFinite(lng) ? lng : undefined);
    // La geocodificación inversa es solo una sugerencia.
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || addressRef.current.trim()) return;
    try {
      const response = await fetch(`/api/v1/locations/reverse?lat=${lat}&lng=${lng}`);
      if (!response.ok) return;
      const body = (await response.json()) as { data?: { address?: string } };
      if (body.data?.address && !addressRef.current.trim()) {
        addressRef.current = body.data.address;
        setAddress(body.data.address);
      }
    } catch {
      // Las coordenadas y la entrada manual siguen disponibles.
    }
  }
  function resetForAnother() {
    formRef.current?.reset();
    setRevision(0);
    setLength(0);
    setStatus(canDraft ? "DRAFT" : "PENDING_REVIEW");
    setContent(emptyContent);
    setCoverMediaId(undefined);
    setCoverUrl("");
    setSelectedCategoryIds([]);
    setOccurrences([emptyOccurrence()]);
    setPreview(null);
    setFeedback("");
    addressRef.current = "";
    setAddress("");
    setCityId("");
    setLatitude(undefined);
    setLongitude(undefined);
    setEditorKey((value) => value + 1);
    setUploaderKey((value) => value + 1);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || uploading) return;
    const form = new FormData(event.currentTarget);
    setLoading(true);
    setFeedback("");
    const lat = form.get("lat");
    const lng = form.get("lng");
    if (kind === "place" && Boolean(lat) !== Boolean(lng)) {
      setFeedback("Completa la latitud y la longitud juntas.");
      setLoading(false);
      return;
    }
    const common = {
      name: form.get("name"),
      slug: form.get("slug") || undefined,
      summary: form.get("summary"),
      content: richTextForStorage(content),
      coverMediaId,
      address: form.get("address"),
      cityId: form.get("cityId"),
      lat: lat ? Number(lat) : undefined,
      lng: lng ? Number(lng) : undefined,
      categoryIds: selectedCategoryIds,
      status,
    };
    let datedOccurrences = occurrences;
    if (kind === "event") {
      try {
        datedOccurrences = occurrences.map((occurrence) => ({
          ...occurrence,
          startsAt: eventInputToIso(occurrence.startsAt, occurrence.timezone),
          endsAt: eventInputToIso(occurrence.endsAt, occurrence.timezone),
        }));
        if (datedOccurrences.some((o) => Date.parse(o.endsAt) <= Date.parse(o.startsAt))) {
          setFeedback("Cada sesión debe terminar después de su hora de inicio.");
          setLoading(false);
          return;
        }
      } catch {
        setFeedback("Revisa las fechas y la zona horaria de cada sesión.");
        setLoading(false);
        return;
      }
    }
    const body =
      kind === "event"
        ? {
<<<<<<< HEAD
            ...common,
            price: Number(form.get("price")),
            capacity: form.get("capacity") ? Number(form.get("capacity")) : undefined,
            placeId: form.get("placeId"),
            occurrences: datedOccurrences,
          }
=======
          ...common,
          price: Number(form.get("price")),
          capacity: form.get("capacity") ? Number(form.get("capacity")) : undefined,
          placeId: form.get("placeId"),
          occurrences,
        }
>>>>>>> origin/master
        : common;
    try {
      const resource = kind === "event" ? "events" : "places";
      const response = await fetch(`/api/v1/${resource}${initial ? `/${initial.id}` : ""}`, {
        method: initial ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        const message =
          response.status === 422
            ? "Revisa los campos obligatorios y el formato del enlace."
            : response.status === 409
              ? "Ya existe un registro con esos datos. Revisa el enlace."
              : response.status === 401
                ? "Tu sesión terminó. Inicia sesión de nuevo."
                : response.status === 403
                  ? "Tu cuenta no tiene permiso para guardar este cambio."
                  : (result?.error?.message ?? "No fue posible guardar. Revisa los datos.");
        setFeedback(message);
        await Swal.fire({ title: "No se pudo guardar", text: message, icon: "error" });
        return;
      }
      setFeedback("");
      setRevision(0);
      setCopyFailed(!writeDraft(storageKey, null));
      const result = await Swal.fire({
        title: initial
          ? kind === "event"
            ? "Evento actualizado"
            : "Lugar actualizado"
          : kind === "event"
            ? "Evento creado"
            : "Lugar creado",
        text:
          status === "DRAFT"
            ? "Borrador guardado. Puedes continuar desde Mi cuenta."
            : status === "PENDING_REVIEW"
              ? "Tu propuesta está pendiente de revisión."
              : status === "PUBLISHED"
                ? "El contenido ya está publicado."
                : "Los cambios se guardaron correctamente.",
        icon: "success",
        showCancelButton: true,
        confirmButtonText: initial ? "Seguir editando" : "Crear otro",
        cancelButtonText: "Volver a gestión",
        reverseButtons: true,
        focusConfirm: true,
      });
      if (result.isConfirmed && !initial) resetForAnother();
      else if (!result.isConfirmed) router.push(panelPath);
    } catch {
      setFeedback("No fue posible conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Box
      component="form"
      key={editorKey}
      ref={formRef}
<<<<<<< HEAD
      onChangeCapture={(event) => {
        const input = event.target;
        if (
          (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) &&
          input.name &&
          input.type !== "file"
        )
          markDirty();
      }}
      aria-busy={loading || uploading}
      inert={loading}
      onSubmit={submit}
=======
      onSubmit={(event) => {
        event.preventDefault();
        void submit(new FormData(event.currentTarget));
      }}
>>>>>>> origin/master
      sx={{
        width: "100%",
        mx: "auto",
        my: 4,
        p: { xs: 2, sm: 3.5 },
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        gap: 2,
        bgcolor: "background.paper",
        borderRadius: 1.5,
        border: "1px solid #d9e1dc",
        "& > label": { minWidth: 0, gridTemplateColumns: "minmax(0,1fr)" },
        "& input::placeholder, & textarea::placeholder": { opacity: 1, color: "#53665f" },
        "& .field-label": { fontWeight: 700, margin: "0 0 8px" },
      }}
    >
      {copyFailed ? (
        <Typography role="alert" color="error.main">
          No se pudo actualizar la copia local. Guarda los cambios antes de salir.
        </Typography>
      ) : (
        dirty && (
          <Typography color="text.secondary" variant="body2">
            Copia temporal en esta pestaña. Guarda el formulario antes de cerrarla.
          </Typography>
        )
      )}
      <Typography component="h2" variant="h5" sx={{ fontWeight: 700 }}>
        Información básica
      </Typography>
      <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
        Nombre
        <Input name="name" required minLength={3} maxLength={180} defaultValue={defaults?.name} />
      </Box>
      <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
        Enlace (opcional)
        <Input
          name="slug"
          maxLength={180}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          minLength={2}
          title="Usa letras minúsculas sin tildes, números y guiones."
          placeholder="Se genera automáticamente"
          defaultValue={defaults?.slug}
        />
      </Box>
      <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
        Resumen
        <Textarea
          name="summary"
          required
          minLength={10}
          onChange={(e) => setLength(e.target.value.length)}
          maxLength={300}
          rows={2}
          placeholder="Describe la propuesta en una o dos frases…"
          defaultValue={defaults?.summary ?? ""}
        />
        <Typography component="span" variant="caption" color="text.secondary">
          Mínimo 10 caracteres · {length}/300
        </Typography>
      </Box>
      <Box sx={{ display: "grid", gap: 1 }}>
        <Typography component="p" sx={{ m: 0, fontWeight: 600 }}>
          Contenido enriquecido
        </Typography>
        <RichTextEditor
          key={editorKey}
          initialContent={defaults?.content}
          kind={kind === "event" ? "EVENT" : "PLACE"}
          onChange={(value) => {
            markDirty();
            setContent(value);
          }}
          onUploading={setEditorUploading}
        />
      </Box>
      <input type="hidden" name="content" value={JSON.stringify(content)} readOnly />
      <Box sx={{ display: "grid", gap: 1 }}>
        <Typography component="p" sx={{ m: 0, fontWeight: 600 }}>
          Imagen principal
        </Typography>
        <ImageUploader
          key={uploaderKey}
          kind={kind === "event" ? "EVENT" : "PLACE"}
          onUploading={setCoverUploading}
          onUploaded={(url, id) => {
            markDirty();
            setCoverUrl(url);
            setCoverMediaId(id);
          }}
        />
        {coverUrl && (
          <ActionGroup>
            <Box
              component="img"
              src={coverUrl}
              alt="Portada actual"
              sx={{
                width: "min(100%,320px)",
                aspectRatio: "2",
                objectFit: "cover",
                borderRadius: 1.5,
              }}
            />
            <Button
              variant="ghost"
              type="button"
              onClick={() => {
                markDirty();
                setUploaderKey((k) => k + 1);
                setCoverMediaId(null);
                setCoverUrl("");
              }}
            >
              Quitar portada
            </Button>
          </ActionGroup>
        )}
<<<<<<< HEAD
      </div>
      <Typography component="h2" variant="h5" sx={{ fontWeight: 700, mt: 1 }}>
        {kind === "event" ? "Lugar y programación" : "Ubicación"}
      </Typography>
=======
      </Box>
>>>>>>> origin/master
      {kind === "event" ? (
        <EventFormFields
          places={places}
          placeId={defaults?.placeId}
          price={defaults?.price}
          capacity={defaults?.capacity}
          occurrences={occurrences}
          onPlaceChange={markDirty}
          onChange={(value) => {
            markDirty();
            setOccurrences(value);
          }}
        />
      ) : (
        <PlaceFormFields
          cities={cities}
          address={address}
          cityId={cityId}
          latitude={latitude}
          longitude={longitude}
          requiredCoordinates={!initial}
          onAddress={(value) => {
            addressRef.current = value;
            setAddress(value);
          }}
          onCityId={(value) => {
            markDirty();
            setCityId(value);
          }}
          onCoordinates={(lat, lng) => {
            markDirty();
            if (Number.isFinite(lat)) setLatitude(lat);
            else setLatitude(undefined);
            if (Number.isFinite(lng)) setLongitude(lng);
            else setLongitude(undefined);
            if (Number.isFinite(lat) && Number.isFinite(lng)) void updateCoordinates(lat, lng);
          }}
          onSelect={(value) => {
            markDirty();
            applyLocation(value);
          }}
        />
      )}
      <Typography component="h2" variant="h5" sx={{ fontWeight: 700, mt: 1 }}>
        Publicación
      </Typography>
      <MultiSelect
        label="Categorías"
        options={categories}
        value={selectedCategoryIds}
        onChange={(value) => {
          markDirty();
          setSelectedCategoryIds(value);
        }}
      />
      <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
        Estado
        <Select
          name="status"
          inputProps={{ "aria-label": "Estado" }}
          value={status}
          onChange={(e) => {
            markDirty();
            setStatus(String(e.target.value));
          }}
        >
          {(canDraft || initial?.status === "DRAFT") && <MenuItem value="DRAFT">Borrador</MenuItem>}
          <MenuItem value="PENDING_REVIEW">Enviar a revisión</MenuItem>
          {canPublishDirect && <MenuItem value="PUBLISHED">Publicar ahora</MenuItem>}
          {initial?.status === "PUBLISHED" && !canPublishDirect && (
            <MenuItem value="PUBLISHED">Publicado</MenuItem>
          )}
          {initial?.status === "REJECTED" && <MenuItem value="REJECTED">Rechazado</MenuItem>}
          {initial?.status === "ARCHIVED" && <MenuItem value="ARCHIVED">Archivado</MenuItem>}
        </Select>
      </Box>
<<<<<<< HEAD
      <Typography variant="body2" color="text.secondary">
        {status === "DRAFT"
          ? "El borrador no aparecerá en el catálogo. Completa los campos obligatorios para guardarlo."
          : status === "PUBLISHED"
            ? "Al guardar, el contenido será visible en el catálogo."
            : status === "PENDING_REVIEW"
              ? "El contenido deberá aprobarse antes de aparecer en el catálogo."
              : "El contenido no será visible en el catálogo."}
      </Typography>
      {feedback && (
        <Typography color="error.main" role="alert">
          {feedback}
        </Typography>
      )}
      <Box
        sx={{
          borderTop: "1px solid #dde6e2",
          pt: 2,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
        }}
      >
        <Typography role="status" color="text.secondary" variant="body2">
          {uploading
            ? "Subiendo imagen…"
            : loading
              ? "Guardando…"
              : dirty
                ? "Cambios sin guardar"
                : initial
                  ? "Sin cambios pendientes"
                  : ""}
        </Typography>
        <ActionGroup>
          <Button
            type="button"
            disabled={uploading || loading}
            variant="outline"
            onClick={() => {
              if (formRef.current) setPreview(new FormData(formRef.current));
            }}
          >
            Vista previa
          </Button>
          <Button type="submit" disabled={uploading} loading={loading}>
            {status === "DRAFT"
              ? "Guardar borrador"
              : status === "PUBLISHED"
                ? initial?.status === "PUBLISHED"
                  ? "Actualizar publicación"
                  : "Publicar"
                : status === "PENDING_REVIEW"
                  ? "Enviar a revisión"
                  : "Guardar cambios"}
          </Button>
        </ActionGroup>
      </Box>
      {preview && (
        <Modal
          title="Vista previa"
          onClose={() => setPreview(null)}
          size="lg"
          contentSx={{ overflowWrap: "anywhere", "& p": { mb: 1.25 } }}
        >
          <Typography component="h3" variant="h5" sx={{ mb: 2, fontWeight: 700 }}>
            {String(preview.get("name") || "Sin título")}
=======
      {feedback && (
        <Alert severity="error" role="alert">
          {feedback}
        </Alert>
      )}
      <ActionGroup>
        <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
          Vista previa
        </Button>
        <Button type="submit" loading={loading}>
          {initial ? "Actualizar" : "Guardar"}
        </Button>
      </ActionGroup>
      {previewOpen && (
        <Modal title="Vista previa" onClose={() => setPreviewOpen(false)} size="lg">
          <Typography component="h2" variant="h5" id="preview-title">
            {document.querySelector<HTMLInputElement>('input[name="name"]')?.value || "Sin título"}
>>>>>>> origin/master
          </Typography>
          {coverUrl && (
            <Box
              component="img"
              src={coverUrl}
              alt="Portada"
              sx={{ width: "100%", aspectRatio: "2", objectFit: "cover", borderRadius: 2 }}
            />
          )}
          {kind === "event" ? (
            <>
              <Typography component="p">
                <strong>Lugar</strong> ·{" "}
                {places.find((p) => p.id === preview.get("placeId"))?.name ?? "Por definir"}
              </Typography>
              <Typography component="p">
                <strong>Precio</strong> ·{" "}
                {Number(preview.get("price"))
                  ? new Intl.NumberFormat("es-CO", {
                      style: "currency",
                      currency: "COP",
                      minimumFractionDigits: 0,
                    }).format(Number(preview.get("price")))
                  : "Entrada libre"}
              </Typography>
              {Boolean(preview.get("capacity")) && (
                <Typography component="p">
                  Aforo · {String(preview.get("capacity"))} personas
                </Typography>
              )}
              <ul>
                {occurrences.map((date, i) => (
                  <li key={date.id ?? i}>
                    {formatEventInput(date.startsAt, date.timezone).replace("T", " ") ||
                      "Inicio por definir"}{" "}
                    a{" "}
                    {formatEventInput(date.endsAt, date.timezone).replace("T", " ") ||
                      "fin por definir"}{" "}
                    ({date.timezone})
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <Typography component="p">
              {address || "Dirección por definir"} ·{" "}
              {cities.find((c) => c.id === cityId)?.name ?? "Ciudad por definir"}
            </Typography>
          )}
          <Typography component="p">{String(preview.get("summary") || "Sin resumen")}</Typography>
          <RichTextRenderer content={content as never} />
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {selectedCategoryIds.map((id) => (
              <Chip
                key={id}
                label={categories.find((category) => category.id === id)?.name}
                size="small"
                color="secondary"
              />
            ))}
          </Box>
          <Button type="button" onClick={() => setPreview(null)}>
            Volver a editar
          </Button>
        </Modal>
      )}
    </Box>
  );
}
