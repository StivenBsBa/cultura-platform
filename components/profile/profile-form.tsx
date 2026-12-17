"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ImageUploader } from "@/components/admin/image-uploader";
import { FormField, Input, Textarea } from "@/components/ui/form-field";
import { CityAutocomplete } from "@/components/public/city-autocomplete";
import { SocialLinksField } from "@/components/ui/social-links-field";
import type { PlaceSocialLinks } from "@/lib/content/place-attributes";
import type { CityDraft } from "@/lib/validations/common";
import { Button } from "@/components/ui/button";
import { roleLabels } from "@/lib/utils/user-role";
import { Alert, Avatar, Box, Button as MuiButton, Chip, Typography } from "@mui/material";
import { ShieldCheck, X } from "lucide-react";

export function ProfileForm({
  id,
  name,
  role,
  image,
  bio,
  organization,
  phone,
  website,
  socialLinks,
  cityId,
  cities = [],
  autoFocusName = false,
  onClose,
}: {
  id: string;
  name: string;
  role: "USER" | "CREATOR" | "ADMIN";
  image?: string | null;
  bio?: string | null;
  organization?: string | null;
  phone?: string | null;
  website?: string | null;
  socialLinks?: PlaceSocialLinks | null;
  cityId?: string | null;
  cities?: Array<{ id: string; name: string }>;
  autoFocusName?: boolean;
  onClose?: () => void;
}) {
  const [currentName, setName] = useState(name);
  const [currentImage, setImage] = useState(image ?? "");
  const [currentBio, setBio] = useState(bio ?? "");
  const [currentOrg, setOrg] = useState(organization ?? "");
  const [currentPhone, setPhone] = useState(phone ?? "");
  const [currentWebsite, setWebsite] = useState(website ?? "");
  const [currentSocialLinks, setSocialLinks] = useState<PlaceSocialLinks | null>(
    socialLinks ?? null,
  );
  const [currentCityId, setCityId] = useState(cityId ?? "");
  const [currentCityDraft, setCityDraft] = useState<CityDraft | null>(null);
  const [status, setStatus] = useState("");
  const [uploadStatus, setUploadStatus] = useState("");
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploaderResetKey, setUploaderResetKey] = useState(0);
  const router = useRouter();

  useEffect(() => {
    if (autoFocusName) {
      document.getElementById("profile-name")?.focus();
    }
  }, [autoFocusName]);

  const socialChanged =
    JSON.stringify(currentSocialLinks ?? null) !== JSON.stringify(socialLinks ?? null);

  const changed =
    currentName.trim() !== name ||
    currentImage !== (image ?? "") ||
    currentBio.trim() !== (bio ?? "") ||
    currentOrg.trim() !== (organization ?? "") ||
    currentPhone.trim() !== (phone ?? "") ||
    currentWebsite.trim() !== (website ?? "") ||
    socialChanged ||
    currentCityId !== (cityId ?? "") ||
    currentCityDraft !== null;

  function cancel() {
    if (!changed) {
      onClose?.();
      return;
    }
    setName(name);
    setImage(image ?? "");
    setBio(bio ?? "");
    setOrg(organization ?? "");
    setPhone(phone ?? "");
    setWebsite(website ?? "");
    setSocialLinks(socialLinks ?? null);
    setCityId(cityId ?? "");
    setCityDraft(null);
    setStatus("");
    setUploadStatus("");
    setUploaderResetKey((key) => key + 1);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (loading || uploading || !changed) return;
    if (currentName.trim().length < 2) {
      setStatus("Escribe al menos dos caracteres para el nombre.");
      document.getElementById("profile-name")?.focus();
      return;
    }
    setLoading(true);
    setStatus("");
    try {
      const payload: Record<string, unknown> = {};
      if (currentName.trim() !== name) payload.name = currentName.trim();
      if (currentImage !== (image ?? "")) payload.image = currentImage || null;
      if (currentBio.trim() !== (bio ?? "")) payload.bio = currentBio.trim() || null;
      if (currentOrg.trim() !== (organization ?? ""))
        payload.organization = currentOrg.trim() || null;
      if (currentPhone.trim() !== (phone ?? "")) payload.phone = currentPhone.trim() || null;
      if (currentWebsite.trim() !== (website ?? ""))
        payload.website = currentWebsite.trim() || null;
      if (socialChanged) payload.socialLinks = currentSocialLinks;
      if (currentCityDraft) {
        payload.cityDraft = currentCityDraft;
      } else if (currentCityId !== (cityId ?? "")) {
        payload.cityId = currentCityId || null;
      }

      const response = await fetch("/api/v1/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        const firstFieldError = result?.error?.fields
          ? Object.values(result.error.fields)[0]
          : null;
        setStatus(
          (typeof firstFieldError === "string" && firstFieldError) ||
            result?.error?.message ||
            "No fue posible guardar los cambios.",
        );
        return;
      }
      setName(currentName.trim());
      setBio(currentBio.trim());
      setOrg(currentOrg.trim());
      setPhone(currentPhone.trim());
      setWebsite(currentWebsite.trim());
      setCityDraft(null);
      if (result?.data?.cityId) setCityId(result.data.cityId);
      setStatus("Perfil actualizado correctamente.");
      router.refresh();
    } catch {
      setStatus("No fue posible conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  const uploadIsError =
    uploadStatus.includes("no permitido") ||
    uploadStatus.includes("superar") ||
    uploadStatus.includes("No se pudo") ||
    uploadStatus.includes("No fue posible");

  return (
    <Box
      component="form"
      aria-label="Editar perfil"
      aria-busy={loading || uploading}
      onSubmit={submit}
      sx={{
        display: "grid",
        minWidth: 0,
        gridTemplateColumns: "minmax(0,1fr)",
        gap: 2.5,
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          pb: 2,
          borderBottom: "1px solid #edf0ed",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, minWidth: 0 }}>
          <Box sx={{ position: "relative", display: "inline-flex", flexShrink: 0 }}>
            <Avatar
              src={currentImage || undefined}
              alt={currentImage ? "Vista previa del avatar" : `Avatar de ${currentName || name}`}
              sx={{
                width: { xs: 76, sm: 96 },
                height: { xs: 76, sm: 96 },
                bgcolor: "#dfeae4",
                color: "#205948",
                fontWeight: 800,
                fontSize: "2rem",
                border: "3px solid #edf3ef",
              }}
            >
              {(currentName || name).slice(0, 1).toUpperCase()}
            </Avatar>
            <Box sx={{ position: "absolute", right: -4, bottom: -4 }}>
              <ImageUploader
                key={uploaderResetKey}
                variant="avatar-icon"
                showPreview={false}
                kind="USER"
                entityId={id}
                disabled={loading}
                onUploading={setUploading}
                onStatusChange={setUploadStatus}
                onUploaded={(url) => {
                  setImage(url);
                  setStatus("");
                }}
              />
            </Box>
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Typography
              component="h2"
              sx={{
                m: 0,
                fontSize: { xs: "1.25rem", sm: "1.5rem" },
                fontWeight: 800,
                fontFamily: "Georgia, serif",
                color: "#153c32",
                overflowWrap: "anywhere",
              }}
            >
              {currentName || name}
            </Typography>
            <Chip
              size="small"
              icon={<ShieldCheck size={14} aria-hidden="true" />}
              label={roleLabels[role]}
              sx={{ mt: 0.75, bgcolor: "#fff1e7", color: "#9a3f2c", border: "1px solid #edb89e" }}
            />
          </Box>
        </Box>

        <MuiButton
          type="button"
          variant="outlined"
          startIcon={<X size={17} aria-hidden="true" />}
          disabled={loading || uploading}
          onClick={() => onClose?.()}
          sx={{ minHeight: 44, borderColor: "#205948", color: "#205948" }}
        >
          Cerrar edición
        </MuiButton>
      </Box>

      {uploadStatus && (
        <Alert
          severity={
            uploadIsError ? "error" : uploadStatus.includes("correctamente") ? "success" : "info"
          }
          role="status"
          sx={{ py: 0.25 }}
        >
          {uploadStatus}
        </Alert>
      )}

      <Box>
        <Typography component="h3" variant="h6" sx={{ fontWeight: 800 }}>
          Editar información
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
          Los campos adicionales son opcionales. Usa el icono de cámara sobre tu foto para
          cambiarla.
        </Typography>
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
          gap: 2,
        }}
      >
        <FormField
          label="Nombre visible"
          htmlFor="profile-name"
          hint="Este nombre se mostrará en tu perfil y en tus publicaciones."
        >
          <Input
            id="profile-name"
            value={currentName}
            disabled={loading}
            minLength={2}
            maxLength={100}
            onChange={(event) => {
              setName(event.target.value);
              setStatus("");
            }}
            required
            autoComplete="name"
          />
        </FormField>

        <FormField
          label="Organización o colectivo (opcional)"
          htmlFor="profile-organization"
          hint="Ej. Museo, colectivo cultural o entidad."
        >
          <Input
            id="profile-organization"
            value={currentOrg}
            disabled={loading}
            maxLength={120}
            placeholder="Nombre de tu organización"
            onChange={(event) => {
              setOrg(event.target.value);
              setStatus("");
            }}
          />
        </FormField>

        <Box sx={{ minWidth: 0 }}>
          <CityAutocomplete
            key={uploaderResetKey}
            label="Ciudad (opcional)"
            initialCityId={cityId ?? null}
            initialLabel={cities.find((c) => c.id === cityId)?.name ?? ""}
            cities={cities.map((c) => ({ id: c.id, label: c.name }))}
            disabled={loading}
            onChange={(selection) => {
              setCityId(selection.cityId ?? "");
              setCityDraft(selection.cityDraft);
              setStatus("");
            }}
          />
        </Box>

        <FormField
          label="Teléfono / WhatsApp (opcional)"
          htmlFor="profile-phone"
          hint="Solo visible en tu cuenta y gestión administrativa."
        >
          <Input
            id="profile-phone"
            type="tel"
            value={currentPhone}
            disabled={loading}
            maxLength={30}
            placeholder="Ej. +57 300 123 4567"
            onChange={(event) => {
              setPhone(event.target.value);
              setStatus("");
            }}
            autoComplete="tel"
          />
        </FormField>

        <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
          <FormField
            label="Sitio web principal (opcional)"
            htmlFor="profile-website"
            hint="Debe iniciar con https:// o http://"
          >
            <Input
              id="profile-website"
              type="url"
              value={currentWebsite}
              disabled={loading}
              maxLength={255}
              placeholder="https://tu-sitio.org"
              onChange={(event) => {
                setWebsite(event.target.value);
                setStatus("");
              }}
              autoComplete="url"
            />
          </FormField>
        </Box>

        <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
          <SocialLinksField
            label="Redes sociales (opcional)"
            value={currentSocialLinks}
            disabled={loading}
            onChange={(next) => {
              setSocialLinks(next);
              setStatus("");
            }}
          />
        </Box>
      </Box>

      <FormField
        label="Biografía corta (opcional)"
        htmlFor="profile-bio"
        hint={`${currentBio.length}/300 caracteres`}
      >
        <Textarea
          id="profile-bio"
          value={currentBio}
          disabled={loading}
          maxLength={300}
          rows={3}
          placeholder="Cuéntanos brevemente sobre ti o tu labor cultural…"
          onChange={(event) => {
            setBio(event.target.value);
            setStatus("");
          }}
        />
      </FormField>

      {status && (
        <Alert
          severity={status.includes("correctamente") ? "success" : "error"}
          role={status.includes("correctamente") ? "status" : "alert"}
        >
          {status}
        </Alert>
      )}

      <Box
        sx={{
          display: "flex",
          justifyContent: "flex-end",
          flexWrap: "wrap",
          gap: 1.5,
          pt: 1.5,
          borderTop: "1px solid #edf0ed",
        }}
      >
        <Button type="button" variant="outline" onClick={cancel} disabled={loading || uploading}>
          Cancelar
        </Button>
        <Button type="submit" disabled={loading || uploading || !changed} loading={loading}>
          Guardar cambios
        </Button>
      </Box>
    </Box>
  );
}
