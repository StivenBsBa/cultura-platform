"use client";
import {
  useCallback,
  useEffect,
  useSyncExternalStore,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";
import { useUnsavedChanges } from "./use-unsaved-changes";
import { eventFields } from "./event-fields";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { ImageUploader } from "@/components/admin/image-uploader";
import { draftKey, readDraft, writeDraft } from "./content-draft";
import { mediaObjectUrl, richTextForStorage } from "@/lib/content/rich-text-media";
import { type LocationResult } from "@/components/public/location-autocomplete";
import { EventFormFields } from "@/components/admin/event-form-fields";
import { CoverPicker } from "@/components/places/cover-picker";
import { PlaceFormFields, type GalleryItem } from "@/components/admin/place-form-fields";
import type { CityDraft } from "@/lib/validations/common";
import {
  WEEK_DAYS,
  normalizePlaceSchedule,
  normalizePlaceSocialLinks,
  type PlaceSocialLinks,
} from "@/lib/content/place-attributes";
import { type SelectedPlaceDetails } from "@/components/events/place-selector";
import { EventDetailView } from "@/components/public/event-detail-view";
import { PlaceDetailView } from "@/components/public/place-detail-view";
import { MultiSelect } from "@/components/ui/multi-select";
import { Input, Select, Textarea } from "@/components/ui/form-field";
import { Button } from "@/components/ui/button";
import { Box, MenuItem, Paper, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { CheckCircle2, Circle, Monitor, Smartphone } from "lucide-react";
import { ActionGroup } from "@/components/ui/entity-card";
import { Modal } from "@/components/ui/modal";

type Props = {
  actorId: string;
  version?: string;
  kind: "event" | "place";
  categories?: Array<{ id: string; name: string }>;
  panelPath?: string;
  withdrawn?: boolean;
  foreign?: boolean;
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
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    price?: string;
    capacity?: number | null;
    modality?: "IN_PERSON" | "VIRTUAL" | "HYBRID";
    registrationUrl?: string | null;
    virtualUrl?: string | null;
    virtualUrlPrivate?: boolean;
    audience?: string | null;
    placeId?: string;
    occurrences?: Array<{
      id?: string;
      startsAt: string;
      endsAt: string;
      timezone: string;
      isRescheduled?: boolean;
      rescheduleNote?: string | null;
    }>;
    address?: string;
    openingHours?: string | null;
    phone?: string | null;
    email?: string | null;
    website?: string | null;
    schedule?: unknown;
    socialLinks?: unknown;
    accessibility?: string[];
    services?: string[];
    gallery?: GalleryItem[];
    cityId?: string;
    latitude?: number;
    longitude?: number;
  };
};

const emptyContent = { type: "doc", content: [{ type: "paragraph" }] };
type OccurrenceDraft = {
  id?: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  isRescheduled?: boolean;
  rescheduleNote?: string | null;
};
const emptyOccurrence = (): OccurrenceDraft => ({
  startsAt: "",
  endsAt: "",
  timezone: "America/Bogota",
});

function parsePreviewDate(raw: string): Date | string {
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return new Date(`${raw}:00-05:00`);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(raw)) return new Date(`${raw}-05:00`);
  return raw;
}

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
        sx={{
          p: 3,
          my: 3,
          bgcolor: "background.paper",
          borderRadius: 2,
          border: "1px solid #d9e1dc",
          overflowWrap: "anywhere",
        }}
      >
        <Typography component="h2" variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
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

function FormSection({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <Paper
      component="section"
      variant="outlined"
      sx={{
        p: { xs: 2, sm: 3 },
        borderRadius: 2,
        borderColor: "#dde6e2",
        bgcolor: "background.paper",
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        gap: 2,
      }}
    >
      <Box sx={{ pb: 1.25, borderBottom: "1px solid #edf0ed" }}>
        <Typography
          component="h2"
          variant="h5"
          sx={{ fontWeight: 800, fontFamily: "Georgia, serif", color: "#153c32" }}
        >
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {subtitle}
        </Typography>
      </Box>
      {children}
    </Paper>
  );
}

function ContentEditor({
  storageKey,
  recovered,
  version,
  kind,
  categories = [],
  panelPath = "/dashboard",
  withdrawn,
  foreign,
  cities = [],
  initial,
}: Props & { storageKey: string; recovered: Draft }) {
  const currentVersion = useRef(version);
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
  const [selectedPlace, setSelectedPlace] = useState<SelectedPlaceDetails | null>(null);
  const [titleText, setTitleText] = useState(defaults?.name ?? "");
  const [preview, setPreview] = useState<FormData | null>(null);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [revision, setRevision] = useState(recovered ? 1 : 0);
  const dirty = revision > 0;
  const markDirty = useCallback(() => setRevision((value) => value + 1), []);
  const handlePlaceDetails = useCallback((place: SelectedPlaceDetails | null) => {
    setSelectedPlace(place);
  }, []);
  const [copyFailed, setCopyFailed] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [editorUploading, setEditorUploading] = useState(false);
  const uploading = coverUploading || editorUploading;
  useUnsavedChanges(dirty || uploading);
  const [status, setStatus] = useState<string>(initial?.status ?? "DRAFT");
  const [length, setLength] = useState(defaults?.summary?.length ?? 0);
  const [occurrences, setOccurrences] = useState<OccurrenceDraft[]>(
    defaults?.occurrences?.length ? defaults.occurrences : [emptyOccurrence()],
  );
  const [uploaderKey, setUploaderKey] = useState(0);
  const [address, setAddress] = useState(defaults?.address ?? "");
  const [cityId, setCityId] = useState(defaults?.cityId ?? "");
  const [cityDraft, setCityDraft] = useState<CityDraft | null>(null);
  const [latitude, setLatitude] = useState<number | undefined>(defaults?.latitude);
  const [longitude, setLongitude] = useState<number | undefined>(defaults?.longitude);
  const [accessibility, setAccessibility] = useState<string[]>(initial?.accessibility ?? []);
  const [services, setServices] = useState<string[]>(initial?.services ?? []);
  const [gallery, setGallery] = useState<GalleryItem[]>(initial?.gallery ?? []);
  const [placeSocialLinks, setPlaceSocialLinks] = useState<PlaceSocialLinks | null>(
    normalizePlaceSocialLinks(initial?.socialLinks),
  );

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

  function resetForAnother() {
    formRef.current?.reset();
    setRevision(0);
    setLength(0);
    setStatus("DRAFT");
    setContent(emptyContent);
    setCoverMediaId(undefined);
    setCoverUrl("");
    setSelectedCategoryIds([]);
    setSelectedPlace(null);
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
    {
      const fields = event.currentTarget.elements;
      for (const [key, min, max, label] of [
        ["name", 3, 180, "Nombre"],
        ["summary", 10, 300, "Resumen"],
        ["address", 5, 300, "Dirección"],
        ["slug", 2, 180, "Enlace permanente"],
      ] as const) {
        const value = String(form.get(key) ?? "")
          .trim()
          .replace(/\s+/g, " ");
        if ((key === "slug" && !value) || (key === "address" && kind === "event")) continue;
        if (
          value.length < min ||
          value.length > max ||
          (key === "slug" && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value))
        ) {
          const message =
            key === "slug"
              ? "Usa entre 2 y 180 caracteres en minúsculas, números y guiones."
              : label + " debe tener entre " + min + " y " + max + " caracteres.";
          setFeedback(message);
          const field = fields.namedItem(key);
          if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
            field.setCustomValidity(message);
            field.reportValidity();
            field.setCustomValidity("");
          }
          setLoading(false);
          return;
        }
      }
    }
    if (kind === "place") {
      if (Math.abs(Number(lat)) > 90 || Math.abs(Number(lng)) > 180) {
        setFeedback("La latitud debe estar entre −90 y 90, y la longitud entre −180 y 180.");
        setLoading(false);
        return;
      }
      if ((!cityId && !cityDraft) || selectedCategoryIds.length > 8) {
        setFeedback(
          !cityId && !cityDraft
            ? "Selecciona una ciudad desde el catálogo o el mapa."
            : "Elige hasta ocho categorías.",
        );
        setLoading(false);
        return;
      }
    }
    if (kind === "place" && Boolean(lat) !== Boolean(lng)) {
      setFeedback("Completa la latitud y la longitud juntas.");
      setLoading(false);
      return;
    }
    const placeSchedule =
      kind === "place"
        ? normalizePlaceSchedule(
            Object.fromEntries(WEEK_DAYS.map(({ key }) => [key, form.get(`schedule_${key}`)])),
          )
        : undefined;
    const common = {
      name: form.get("name"),
      slug: form.get("slug") || undefined,
      summary: form.get("summary"),
      content: richTextForStorage(content),
      coverMediaId,
      ...(kind === "place"
        ? {
            address: form.get("address"),
            openingHours: String(form.get("openingHours") ?? "").trim() || null,
            phone: String(form.get("phone") ?? "").trim() || null,
            email: String(form.get("email") ?? "").trim() || null,
            website: String(form.get("website") ?? "").trim() || null,
            schedule: placeSchedule,
            socialLinks: placeSocialLinks,
            accessibility,
            services,
            galleryMediaIds: gallery.map((item) => item.id),
            ...(cityId ? { cityId } : {}),
            ...(cityDraft && !cityId ? { cityDraft } : {}),
            lat: lat ? Number(lat) : undefined,
            lng: lng ? Number(lng) : undefined,
          }
        : {}),
      categoryIds: selectedCategoryIds,
      status,
    };
    let eventData;
    if (kind === "event") {
      try {
        eventData = eventFields(form, occurrences, selectedCategoryIds.length);
      } catch (error) {
        setFeedback(error instanceof Error ? error.message : "Revisa los datos del evento.");
        setLoading(false);
        return;
      }
    }
    const body = { ...common, ...eventData };
    try {
      const resource = kind === "event" ? "events" : "places";
      const response = await fetch(`/api/v1/${resource}${initial ? `/${initial.id}` : ""}`, {
        method: initial ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          ...(currentVersion.current ? { "If-Match": JSON.stringify(currentVersion.current) } : {}),
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        const message =
          response.status === 422
            ? "Revisa los campos obligatorios y el formato del enlace."
            : response.status === 409
              ? result?.error?.message === "Resource already exists"
                ? "Ya existe un registro con esos datos. Revisa el enlace."
                : (result?.error?.message ?? "Recarga el contenido.")
              : response.status === 404 && kind === "event"
                ? "El evento o el lugar ya no está disponible. Revisa la ubicación."
                : response.status === 401
                  ? "Tu sesión terminó. Inicia sesión de nuevo."
                  : response.status === 403
                    ? "Tu cuenta no tiene permiso para guardar este cambio."
                    : (result?.error?.message ?? "No fue posible guardar. Revisa los datos.");
        setFeedback(message);
        await Swal.fire({ title: "No se pudo guardar", text: message, icon: "error" });
        return;
      }
      const saved = await response.json();
      if (initial) {
        currentVersion.current = saved.data.updatedAt;
        if (kind === "event") setOccurrences(saved.data.occurrences);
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

  const previewCategories = selectedCategoryIds
    .map((id) => categories.find((category) => category.id === id))
    .filter((cat): cat is { id: string; name: string } => Boolean(cat))
    .map((category) => ({ category }));

  return (
    <Box
      component="form"
      key={editorKey}
      ref={formRef}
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
      sx={{
        width: "100%",
        mx: "auto",
        my: 3.5,
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 316px" },
        alignItems: "start",
        gap: 3,
        "& input::placeholder, & textarea::placeholder": { opacity: 1, color: "#53665f" },
        "& .field-label": { fontWeight: 700, margin: "0 0 8px" },
      }}
    >
      <Box sx={{ display: "grid", gap: 3, minWidth: 0 }}>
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

        <FormSection
          title="Información básica"
          subtitle="Define el nombre, enlace permanente, resumen y temáticas del contenido."
        >
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(0, 1fr)" },
              gap: 2,
            }}
          >
            <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
              Nombre
              <Input
                name="name"
                required
                minLength={3}
                maxLength={180}
                defaultValue={defaults?.name}
                onChange={(e) => setTitleText(e.target.value)}
              />
            </Box>
            <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
              Enlace permanente (opcional)
              <Input
                name="slug"
                maxLength={180}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                minLength={2}
                title="Usa letras minúsculas sin tildes, números y guiones."
                placeholder="Se genera automáticamente"
                defaultValue={defaults?.slug}
              />
              <Typography component="span" variant="caption" color="text.secondary">
                Solo letras minúsculas, números y guiones.
              </Typography>
            </Box>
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
              placeholder="Resume el contenido en una o dos frases…"
              defaultValue={defaults?.summary ?? ""}
            />
            <Typography component="span" variant="caption" color="text.secondary">
              Mínimo 10 caracteres · {length}/300
            </Typography>
          </Box>
          <MultiSelect
            label="Categorías"
            options={categories}
            value={selectedCategoryIds}
            onChange={(value) => {
              markDirty();
              setSelectedCategoryIds(value);
            }}
          />
        </FormSection>

        <FormSection
          title="Portada y descripción"
          subtitle="Agrega una fotografía principal y redacta la descripción completa con formato e imágenes."
        >
          <div>
            <p className="field-label">Imagen principal</p>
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
            <CoverPicker
              disabled={uploading}
              onPick={(id) => {
                markDirty();
                setCoverMediaId(id);
                setCoverUrl(mediaObjectUrl(id));
                setUploaderKey((k) => k + 1);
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
                    border: "1px solid #d9e1dc",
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
          </div>
          <div>
            <p className="field-label">Contenido enriquecido</p>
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
          </div>
          <input type="hidden" name="content" value={JSON.stringify(content)} readOnly />
        </FormSection>

        <FormSection
          title={kind === "event" ? "Lugar y programación" : "Ubicación y contacto"}
          subtitle={
            kind === "event"
              ? "Asocia un lugar publicado, define modalidad, precio, aforo y todas las fechas del evento."
              : "Ubica el lugar en el mapa interactivo, revisa la dirección y agrega horarios o contacto."
          }
        >
          {kind === "event" ? (
            <EventFormFields
              placeId={defaults?.placeId}
              price={defaults?.price}
              capacity={defaults?.capacity}
              modality={initial?.modality}
              registrationUrl={initial?.registrationUrl}
              virtualUrl={initial?.virtualUrl}
              virtualUrlPrivate={initial?.virtualUrlPrivate}
              audience={initial?.audience}
              occurrences={occurrences}
              onPlaceChange={markDirty}
              onPlaceDetails={handlePlaceDetails}
              onChange={(value) => {
                markDirty();
                setOccurrences(value);
              }}
            />
          ) : (
            <PlaceFormFields
              cities={cities}
              address={address}
              openingHours={initial?.openingHours}
              phone={initial?.phone}
              email={initial?.email}
              website={initial?.website}
              schedule={normalizePlaceSchedule(initial?.schedule)}
              socialLinks={placeSocialLinks}
              accessibility={accessibility}
              services={services}
              gallery={gallery}
              cityId={cityId}
              cityDraft={cityDraft}
              latitude={latitude}
              longitude={longitude}
              requiredCoordinates={!initial || initial.latitude !== undefined}
              onAddress={(value) => {
                markDirty();
                addressRef.current = value;
                setAddress(value);
              }}
              onCityId={(value) => {
                markDirty();
                setCityId(value);
                if (value) setCityDraft(null);
              }}
              onCityDraft={(draft) => {
                markDirty();
                setCityDraft(draft);
              }}
              onCoordinates={(lat, lng) => {
                markDirty();
                setLatitude(Number.isFinite(lat) ? lat : undefined);
                setLongitude(Number.isFinite(lng) ? lng : undefined);
              }}
              onSelect={(value) => {
                markDirty();
                applyLocation(value);
              }}
              onAccessibilityChange={(values) => {
                markDirty();
                setAccessibility(values);
              }}
              onServicesChange={(values) => {
                markDirty();
                setServices(values);
              }}
              onGalleryChange={(items) => {
                markDirty();
                setGallery(items);
              }}
              onSocialLinksChange={(links) => {
                markDirty();
                setPlaceSocialLinks(links);
              }}
            />
          )}
        </FormSection>
      </Box>

      <Box
        sx={{
          display: "grid",
          gap: 2.5,
          minWidth: 0,
          position: { lg: "sticky" },
          top: { lg: "calc(var(--cultura-header-height) + 20px)" },
        }}
      >
        <FormSection
          title="Publicación"
          subtitle="Elige si deseas guardar como borrador o publicar directamente en el catálogo."
        >
          <Box component="label" sx={{ display: "grid", gap: 0.75, fontWeight: 600 }}>
            Estado
            <Select
              name="status"
              inputProps={{ "aria-label": "Estado" }}
              disabled={withdrawn}
              value={status}
              onChange={(e) => {
                markDirty();
                setStatus(String(e.target.value));
              }}
            >
              {!withdrawn && !(foreign && initial?.status === "PUBLISHED") && (
                <MenuItem value="DRAFT">Borrador</MenuItem>
              )}
              {!withdrawn && <MenuItem value="PUBLISHED">Publicar ahora</MenuItem>}
              {initial?.status === "ARCHIVED" && <MenuItem value="ARCHIVED">Archivado</MenuItem>}
            </Select>
          </Box>
          <Typography variant="body2" color="text.secondary">
            {withdrawn
              ? "Retirado por administración. Solo ADMIN puede volver a habilitarlo."
              : status === "DRAFT"
                ? "El borrador no aparecerá en el catálogo. Completa los campos obligatorios para guardarlo."
                : status === "PUBLISHED"
                  ? "Al guardar, el contenido será visible en el catálogo."
                  : "El contenido no será visible en el catálogo."}
          </Typography>

          <Box
            aria-label="Lista de verificación"
            sx={{
              p: 1.5,
              borderRadius: 1.5,
              bgcolor: "#fafaf7",
              border: "1px solid #e2e8e4",
              display: "grid",
              gap: 0.75,
            }}
          >
            <Typography
              variant="caption"
              sx={{ fontWeight: 800, color: "#153c32", textTransform: "uppercase" }}
            >
              Completitud de la ficha
            </Typography>
            {[
              { label: "Título (mín. 3 caracteres)", done: titleText.trim().length >= 3 },
              { label: "Resumen (mín. 10 caracteres)", done: length >= 10 },
              { label: "Categoría seleccionada", done: selectedCategoryIds.length > 0 },
              { label: "Imagen de portada", done: Boolean(coverUrl) },
              kind === "event"
                ? {
                    label: "Fecha con inicio y fin",
                    done: occurrences.some((o) => Boolean(o.startsAt && o.endsAt)),
                  }
                : {
                    label: "Dirección, ciudad y coordenadas",
                    done: Boolean(
                      address.trim().length >= 5 &&
                      cityId &&
                      latitude !== undefined &&
                      longitude !== undefined,
                    ),
                  },
            ].map((check) => (
              <Box
                key={check.label}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.75,
                  color: check.done ? "#205948" : "text.secondary",
                  fontSize: "0.82rem",
                  fontWeight: check.done ? 600 : 400,
                }}
              >
                {check.done ? (
                  <CheckCircle2 size={15} aria-hidden="true" />
                ) : (
                  <Circle size={15} aria-hidden="true" />
                )}
                <span>{check.label}</span>
              </Box>
            ))}
          </Box>

          {feedback && (
            <Typography color="error.main" role="alert">
              {feedback}
            </Typography>
          )}
          <Box
            sx={{
              borderTop: "1px solid #dde6e2",
              pt: 2,
              display: "grid",
              gap: 1.25,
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
                  if (formRef.current) {
                    setPreviewDevice("desktop");
                    setPreview(new FormData(formRef.current));
                  }
                }}
              >
                Vista previa
              </Button>
              <Button type="submit" disabled={uploading || loading} loading={loading}>
                {status === "DRAFT"
                  ? "Guardar borrador"
                  : status === "PUBLISHED"
                    ? initial?.status === "PUBLISHED"
                      ? "Actualizar publicación"
                      : "Publicar"
                    : "Guardar cambios"}
              </Button>
            </ActionGroup>
          </Box>
        </FormSection>
      </Box>

      {preview && (
        <Modal
          title="Vista previa"
          onClose={() => setPreview(null)}
          size="lg"
          contentSx={{ overflowWrap: "anywhere" }}
        >
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.25,
              mb: 2,
              px: 1.5,
              py: 1,
              borderRadius: 1.5,
              bgcolor: "#f3f8f5",
              border: "1px solid #d9e1dc",
            }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              Así se verá esta ficha al publicarse en Cultura Platform.
            </Typography>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={previewDevice}
              aria-label="Tamaño de vista previa"
              onChange={(_, val) => {
                if (val) setPreviewDevice(val);
              }}
            >
              <ToggleButton
                value="desktop"
                aria-label="Vista escritorio"
                sx={{ gap: 0.5, px: 1.25 }}
              >
                <Monitor size={14} aria-hidden="true" />
                Escritorio
              </ToggleButton>
              <ToggleButton value="mobile" aria-label="Vista móvil" sx={{ gap: 0.5, px: 1.25 }}>
                <Smartphone size={14} aria-hidden="true" />
                Móvil
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>
          <Box
            sx={
              previewDevice === "mobile"
                ? {
                    maxWidth: 390,
                    mx: "auto",
                    p: 2,
                    border: "1px solid #d9e1dc",
                    borderRadius: 2.5,
                    bgcolor: "var(--cultura-cream)",
                  }
                : undefined
            }
          >
            {kind === "event" ? (
              <EventDetailView
                preview
                event={{
                  name: String(preview.get("name") || "Sin título"),
                  slug: String(preview.get("slug") || "vista-previa"),
                  summary: String(preview.get("summary") || "") || null,
                  content,
                  price: Number(preview.get("price") || 0),
                  capacity: preview.get("capacity") ? Number(preview.get("capacity")) : null,
                  modality: String(preview.get("modality") || "IN_PERSON") as
                    | "IN_PERSON"
                    | "VIRTUAL"
                    | "HYBRID",
                  registrationUrl: String(preview.get("registrationUrl") || "") || null,
                  virtualUrl: String(preview.get("virtualUrl") || "") || null,
                  virtualUrlPrivate: preview.get("virtualUrlPrivate") === "on",
                  audience: String(preview.get("audience") || "") || null,
                  coverMedia: coverUrl ? { url: coverUrl, alt: "Portada" } : null,
                  categories: previewCategories,
                  place: selectedPlace
                    ? {
                        name: selectedPlace.name,
                        slug: selectedPlace.slug,
                        address: selectedPlace.address,
                        city: selectedPlace.city,
                      }
                    : preview.get("placeName")
                      ? {
                          name: String(preview.get("placeName")),
                          address: "",
                          city: { name: "Ubicación por confirmar" },
                        }
                      : null,
                  occurrences: occurrences.map((occ) => ({
                    id: occ.id,
                    startsAt: parsePreviewDate(occ.startsAt),
                    endsAt: parsePreviewDate(occ.endsAt),
                    isRescheduled: occ.isRescheduled,
                    rescheduleNote: occ.rescheduleNote,
                  })),
                }}
                point={
                  selectedPlace?.latitude !== undefined && selectedPlace?.longitude !== undefined
                    ? { latitude: selectedPlace.latitude, longitude: selectedPlace.longitude }
                    : undefined
                }
              />
            ) : (
              <PlaceDetailView
                preview
                place={{
                  name: String(preview.get("name") || "Sin título"),
                  slug: String(preview.get("slug") || "vista-previa"),
                  summary: String(preview.get("summary") || "") || null,
                  content,
                  address: address || "Dirección por definir",
                  openingHours: String(preview.get("openingHours") || "") || null,
                  phone: String(preview.get("phone") || "") || null,
                  email: String(preview.get("email") || "") || null,
                  website: String(preview.get("website") || "") || null,
                  schedule: normalizePlaceSchedule(
                    Object.fromEntries(
                      WEEK_DAYS.map(({ key }) => [key, preview.get(`schedule_${key}`)]),
                    ),
                  ),
                  socialLinks: placeSocialLinks,
                  accessibility,
                  services,
                  gallery: gallery.map((item) => ({ media: item })),
                  coverMedia: coverUrl ? { url: coverUrl, alt: "Portada" } : null,
                  categories: previewCategories,
                  cityLabel:
                    cities.find((c) => c.id === cityId)?.name ??
                    (cityDraft ? `${cityDraft.name}, ${cityDraft.region}` : "Ciudad por definir"),
                }}
                point={
                  latitude !== undefined &&
                  longitude !== undefined &&
                  Math.abs(latitude) <= 90 &&
                  Math.abs(longitude) <= 180
                    ? { latitude, longitude }
                    : undefined
                }
              />
            )}
          </Box>
          <Box
            sx={{
              mt: 3,
              pt: 2,
              borderTop: "1px solid #dde6e2",
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <Button type="button" onClick={() => setPreview(null)}>
              Volver a editar
            </Button>
          </Box>
        </Modal>
      )}
    </Box>
  );
}
