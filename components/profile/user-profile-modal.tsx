"use client";
import { useState, type FormEvent } from "react";
import { Alert, Avatar, Box, Chip, Typography } from "@mui/material";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-field";
import { Modal } from "@/components/ui/modal";
import { ActionGroup } from "@/components/ui/entity-card";
import { CityAutocomplete } from "@/components/public/city-autocomplete";
import { SocialLinksDisplay, SocialLinksField } from "@/components/ui/social-links-field";
import { normalizePlaceSocialLinks, type PlaceSocialLinks } from "@/lib/content/place-attributes";
import type { CityDraft } from "@/lib/validations/common";
import { formatRoleLabel } from "@/lib/utils/user-role";

export type Account = {
  id: string;
  name: string;
  email: string;
  role: string;
  image: string | null;
  bio?: string | null;
  organization?: string | null;
  phone?: string | null;
  website?: string | null;
  socialLinks?: PlaceSocialLinks | null;
  cityId?: string | null;
  city?: { id: string; name: string; region?: { name: string } | null } | null;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
  _count: {
    events: number;
    places: number;
    mediaAssets: number;
    eventFavorites: number;
    placeFavorites: number;
  };
};

type Mode = "detail" | "edit" | "role" | "password" | "delete";

const titles = {
  detail: "Datos de la cuenta",
  edit: "Editar cuenta",
  role: "Confirmar cambio de rol",
  password: "Restablecer contraseña",
  delete: "Eliminar cuenta",
};

function makeInitialDraft(user: Account) {
  return {
    name: user.name,
    email: user.email,
    role: user.role,
    image: user.image,
    organization: user.organization ?? "",
    cityId: user.cityId ?? null,
    cityDraft: null as CityDraft | null,
    phone: user.phone ?? "",
    website: user.website ?? "",
    socialLinks: normalizePlaceSocialLinks(user.socialLinks),
    bio: user.bio ?? "",
  };
}

function EmptyValue() {
  return (
    <Typography
      component="span"
      variant="body2"
      sx={{ color: "text.secondary", fontStyle: "italic" }}
    >
      Sin información
    </Typography>
  );
}

export function UserProfileModal({
  user,
  cities = [],
  onClose,
  onDone,
}: {
  user: Account;
  cities?: Array<{ id: string; label: string }>;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [mode, setMode] = useState<Mode>("detail");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(() => makeInitialDraft(user));
  const { events, places, mediaAssets, eventFavorites, placeFavorites } = user._count;
  const dependencies = !!(events || places || mediaAssets || user.image);
  const favorites = eventFavorites + placeFavorites;
  const summary = `${events} eventos · ${places} lugares · ${mediaAssets} imágenes · ${favorites} favoritos`;
  const initialCityLabel = user.city
    ? user.city.region
      ? `${user.city.name}, ${user.city.region.name}`
      : user.city.name
    : "";
  const initialSocialLinks = normalizePlaceSocialLinks(user.socialLinks);

  const changes: Record<string, unknown> = {};
  if (draft.name.trim() !== user.name) changes.name = draft.name;
  if (draft.email.trim().toLowerCase() !== user.email.toLowerCase()) changes.email = draft.email;
  if (draft.role !== user.role) changes.role = draft.role;
  if (draft.image !== user.image) changes.image = draft.image;
  if (draft.organization.trim() !== (user.organization ?? ""))
    changes.organization = draft.organization.trim() || null;
  if (draft.cityDraft) {
    changes.cityDraft = draft.cityDraft;
  } else if ((draft.cityId ?? null) !== (user.cityId ?? null)) {
    changes.cityId = draft.cityId || null;
  }
  if (draft.phone.trim() !== (user.phone ?? "")) changes.phone = draft.phone.trim() || null;
  if (draft.website.trim() !== (user.website ?? "")) changes.website = draft.website.trim() || null;
  if (JSON.stringify(draft.socialLinks ?? null) !== JSON.stringify(initialSocialLinks ?? null)) {
    changes.socialLinks = draft.socialLinks;
  }
  if (draft.bio.trim() !== (user.bio ?? "")) changes.bio = draft.bio.trim() || null;

  function go(next: Mode) {
    setError("");
    setMode(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || mode === "detail") return;
    if (mode === "edit") {
      if (draft.name.trim().length < 2)
        return setError("Escribe al menos dos caracteres en el nombre.");
      if (draft.role !== user.role) return go("role");
    }
    const password = mode === "password";
    const deleting = mode === "delete";
    const body = {
      userId: user.id,
      ...(deleting
        ? {}
        : password
          ? { temporaryPassword: new FormData(event.currentTarget).get("temporaryPassword") }
          : {
              ...changes,
              ...(mode === "role" && draft.role === "USER" ? { confirmDemotion: true } : {}),
            }),
    };
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/admin/users" + (password ? "/password" : ""), {
        method: deleting ? "DELETE" : password ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json", "If-Match": JSON.stringify(user.updatedAt) },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        const firstFieldError = result?.error?.fields
          ? Object.values(result.error.fields)[0]
          : null;
        setError(
          (typeof firstFieldError === "string" && firstFieldError) ||
            result?.error?.message ||
            "No se pudo completar la operación.",
        );
        return;
      }
      onDone(
        deleting
          ? "Cuenta eliminada."
          : password
            ? "Contraseña temporal configurada."
            : "Cambios guardados.",
      );
    } catch {
      setError("No se pudo conectar con el servidor. Comprueba la cuenta antes de reintentar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={titles[mode]}
      onClose={() => {
        if (!busy) onClose();
      }}
      contentSx={{ overflowWrap: "anywhere" }}
    >
      <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", mb: 2 }}>
        <Avatar
          alt=""
          src={user.image ?? undefined}
          sx={{ width: 52, height: 52, bgcolor: "secondary.main" }}
        >
          {user.name.slice(0, 1).toUpperCase()}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700 }}>{user.name}</Typography>
          <Typography variant="body2">{user.email}</Typography>
        </Box>
      </Box>
      {mode === "detail" ? (
        <Box sx={{ display: "grid", gap: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <Chip
              label={formatRoleLabel(user.role)}
              size="small"
              color="secondary"
              variant="outlined"
            />
            <Typography variant="body2">
              Registro ·{" "}
              {new Date(user.createdAt).toLocaleDateString("es-CO", {
                timeZone: "America/Bogota",
                dateStyle: "long",
              })}
            </Typography>
          </Box>
          <Typography>{summary}</Typography>
          <Box
            component="dl"
            sx={{
              m: 0,
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
              gap: 1.25,
              p: 1.5,
              borderRadius: 1.5,
              bgcolor: "#fafaf7",
              border: "1px solid #e2e8e4",
            }}
          >
            <Box>
              <Typography
                component="dt"
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700 }}
              >
                Organización
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                {user.organization ? user.organization : <EmptyValue />}
              </Typography>
            </Box>
            <Box>
              <Typography
                component="dt"
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700 }}
              >
                Ciudad
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                {initialCityLabel ? initialCityLabel : <EmptyValue />}
              </Typography>
            </Box>
            <Box>
              <Typography
                component="dt"
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700 }}
              >
                Teléfono
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                {user.phone ? user.phone : <EmptyValue />}
              </Typography>
            </Box>
            <Box>
              <Typography
                component="dt"
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700 }}
              >
                Sitio web
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                {user.website ? (
                  <a
                    href={user.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ textDecoration: "underline", color: "inherit" }}
                  >
                    {user.website}
                  </a>
                ) : (
                  <EmptyValue />
                )}
              </Typography>
            </Box>
            <Box>
              <Typography
                component="dt"
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700 }}
              >
                Último acceso
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                {user.lastLoginAt ? (
                  <time dateTime={user.lastLoginAt} suppressHydrationWarning>
                    {new Date(user.lastLoginAt).toLocaleString("es-CO", {
                      timeZone: "America/Bogota",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                ) : (
                  <EmptyValue />
                )}
              </Typography>
            </Box>
            <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
              <Typography
                component="dt"
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700 }}
              >
                Redes sociales
              </Typography>
              <Box component="dd" sx={{ m: 0, mt: 0.5 }}>
                {initialSocialLinks && Object.keys(initialSocialLinks).length > 0 ? (
                  <SocialLinksDisplay value={initialSocialLinks} />
                ) : (
                  <EmptyValue />
                )}
              </Box>
            </Box>
            <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
              <Typography
                component="dt"
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700 }}
              >
                Biografía
              </Typography>
              <Typography component="dd" variant="body2" color="text.secondary" sx={{ m: 0 }}>
                {user.bio ? user.bio : <EmptyValue />}
              </Typography>
            </Box>
          </Box>
          {dependencies && (
            <Alert severity="info">
              Para conservar los datos asociados no se puede eliminar esta cuenta.
            </Alert>
          )}
          <ActionGroup>
            <Button onClick={() => go("edit")}>Editar</Button>
            <Button variant="outline" onClick={() => go("password")}>
              Restablecer contraseña
            </Button>
            <Button
              variant="ghost"
              disabled={dependencies}
              onClick={() => go("delete")}
              sx={{ color: "error.main" }}
            >
              Eliminar
            </Button>
          </ActionGroup>
        </Box>
      ) : (
        <Box
          component="form"
          key={mode}
          onSubmit={submit}
          aria-busy={busy}
          sx={{ display: "grid", gap: 2 }}
        >
          {mode === "edit" && (
            <>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
                  gap: 1.5,
                }}
              >
                <FormField label="Nombre" htmlFor="account-name">
                  <Input
                    autoFocus
                    required
                    id="account-name"
                    value={draft.name}
                    maxLength={100}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  />
                </FormField>
                <FormField label="Correo electrónico" htmlFor="account-email">
                  <Input
                    id="account-email"
                    type="email"
                    required
                    maxLength={254}
                    value={draft.email}
                    onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  />
                </FormField>
                <FormField label="Rol" htmlFor="account-role">
                  <Select
                    native
                    id="account-role"
                    value={draft.role}
                    onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  >
                    <option value="USER">Usuario</option>
                    <option value="CREATOR">Creador</option>
                  </Select>
                </FormField>
                <CityAutocomplete
                  label="Ciudad (opcional)"
                  initialCityId={draft.cityId}
                  initialLabel={initialCityLabel}
                  cities={cities}
                  disabled={busy}
                  onChange={(sel) =>
                    setDraft((prev) => ({
                      ...prev,
                      cityId: sel.cityId,
                      cityDraft: sel.cityDraft,
                    }))
                  }
                />
                <FormField
                  label="Organización o colectivo (opcional)"
                  htmlFor="account-organization"
                >
                  <Input
                    id="account-organization"
                    value={draft.organization}
                    maxLength={120}
                    placeholder="Nombre de la organización"
                    onChange={(e) => setDraft({ ...draft, organization: e.target.value })}
                  />
                </FormField>
                <FormField label="Teléfono / WhatsApp (opcional)" htmlFor="account-phone">
                  <Input
                    id="account-phone"
                    type="tel"
                    value={draft.phone}
                    maxLength={30}
                    placeholder="Ej. +57 300 123 4567"
                    onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  />
                </FormField>
                <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
                  <FormField
                    label="Sitio web principal (opcional)"
                    htmlFor="account-website"
                    hint="Debe iniciar con https:// o http://"
                  >
                    <Input
                      id="account-website"
                      type="url"
                      value={draft.website}
                      maxLength={255}
                      placeholder="https://sitio.org"
                      onChange={(e) => setDraft({ ...draft, website: e.target.value })}
                    />
                  </FormField>
                </Box>
                <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
                  <SocialLinksField
                    label="Redes sociales (opcional)"
                    value={draft.socialLinks}
                    disabled={busy}
                    onChange={(next) => setDraft((prev) => ({ ...prev, socialLinks: next }))}
                  />
                </Box>
                <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
                  <FormField
                    label="Biografía corta (opcional)"
                    htmlFor="account-bio"
                    hint={`${draft.bio.length}/300 caracteres`}
                  >
                    <Textarea
                      id="account-bio"
                      value={draft.bio}
                      maxLength={300}
                      rows={3}
                      placeholder="Descripción breve del perfil…"
                      onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                    />
                  </FormField>
                </Box>
              </Box>
              {user.image && (
                <label>
                  <input
                    type="checkbox"
                    checked={!draft.image}
                    onChange={(e) =>
                      setDraft({ ...draft, image: e.target.checked ? null : user.image })
                    }
                  />{" "}
                  Retirar avatar sin borrar la imagen
                </label>
              )}
            </>
          )}
          {mode === "role" && (
            <>
              <Typography>{summary}</Typography>
              <Alert severity="warning">
                {draft.role === "USER"
                  ? "Perderá la gestión de eventos, lugares e imágenes. El contenido conservará su propietario y visibilidad."
                  : "Podrá crear y publicar directamente sus propios eventos y lugares."}
              </Alert>
            </>
          )}
          {mode === "password" && (
            <>
              <Alert severity="warning">
                Se cerrarán las sesiones vigentes y deberá cambiar la contraseña al ingresar.
              </Alert>
              <FormField
                label="Contraseña temporal"
                htmlFor="temporary-password"
                hint="Entre 8 y 128 caracteres"
              >
                <Input
                  autoFocus
                  required
                  id="temporary-password"
                  name="temporaryPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                />
              </FormField>
            </>
          )}
          {mode === "delete" && (
            <Alert severity="warning">
              Se eliminarán la cuenta y sus favoritos ({favorites}). Esta acción es irreversible.
            </Alert>
          )}
          {error && (
            <Alert severity="error" role="alert">
              {error}
            </Alert>
          )}
          <ActionGroup>
            <Button
              type="button"
              variant="ghost"
              autoFocus={mode === "delete" || mode === "role"}
              disabled={busy}
              onClick={() => {
                if (mode !== "role") setDraft(makeInitialDraft(user));
                go(mode === "role" ? "edit" : "detail");
              }}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant={mode === "delete" ? "destructive" : "primary"}
              disabled={mode === "edit" && !Object.keys(changes).length}
              loading={busy}
            >
              {mode === "delete"
                ? "Sí, eliminar"
                : mode === "role"
                  ? "Confirmar cambio"
                  : mode === "password"
                    ? "Restablecer"
                    : "Guardar"}
            </Button>
          </ActionGroup>
        </Box>
      )}
    </Modal>
  );
}
