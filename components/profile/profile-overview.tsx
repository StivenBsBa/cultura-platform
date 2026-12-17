"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Alert, Avatar, Box, Button as MuiButton, Chip, Typography } from "@mui/material";
import {
  Building2,
  CalendarDays,
  CircleCheck,
  Clock,
  Globe,
  Heart,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  ShieldCheck,
  Tags,
  UserCog,
  Image as ImageIcon,
} from "lucide-react";
import { ImageUploader } from "@/components/admin/image-uploader";
import { SocialLinksDisplay } from "@/components/ui/social-links-field";
import { normalizePlaceSocialLinks } from "@/lib/content/place-attributes";
import { roleLabels } from "@/lib/utils/user-role";
import { ProfileForm } from "./profile-form";

export type ProfileOverviewUser = {
  id: string;
  name: string;
  email: string;
  role: "USER" | "CREATOR" | "ADMIN";
  image: string | null;
  bio?: string | null;
  organization?: string | null;
  phone?: string | null;
  website?: string | null;
  socialLinks?: unknown;
  cityId?: string | null;
  cityName?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProfileOverviewSummary = {
  events: number;
  places: number;
  published: number;
  favorites: number;
  users: number;
  categories: number;
  media: number;
};

export function ProfileOverview({
  user,
  summary,
  permissions,
  cities = [],
}: {
  user: ProfileOverviewUser;
  summary: ProfileOverviewSummary;
  permissions: { create: boolean; manage: boolean };
  cities?: Array<{ id: string; name: string }>;
}) {
  const [editing, setEditing] = useState(false);
  const [previewAvatar, setPreviewAvatar] = useState<string | null>(null);
  const [avatarStatus, setAvatarStatus] = useState("");
  const [savingAvatar, setSavingAvatar] = useState(false);
  const router = useRouter();
  const { create, manage } = permissions;

  const memberSince = new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeZone: "America/Bogota",
  }).format(new Date(user.createdAt));
  const updatedAt = new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeZone: "America/Bogota",
  }).format(new Date(user.updatedAt));

  async function saveQuickAvatar(url: string) {
    setPreviewAvatar(url);
    setSavingAvatar(true);
    setAvatarStatus("Guardando foto de perfil…");
    try {
      const response = await fetch("/api/v1/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: url }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setPreviewAvatar(null);
        setAvatarStatus(result?.error?.message || "No fue posible guardar la foto de perfil.");
        return;
      }
      setAvatarStatus("Foto de perfil actualizada correctamente.");
      router.refresh();
    } catch {
      setPreviewAvatar(null);
      setAvatarStatus("No fue posible conectar con el servidor.");
    } finally {
      setSavingAvatar(false);
    }
  }

  const personal = [
    ...(create
      ? [
          {
            label: "Mis eventos",
            value: summary.events,
            href: manage ? undefined : "/dashboard/gestion/eventos",
            icon: CalendarDays,
          },
          {
            label: "Mis lugares",
            value: summary.places,
            href: manage ? undefined : "/dashboard/gestion/lugares",
            icon: MapPin,
          },
          { label: "Eventos y lugares publicados", value: summary.published, icon: CircleCheck },
        ]
      : []),
    { label: "Favoritos", value: summary.favorites, href: "/dashboard/favoritos", icon: Heart },
  ];
  const management = [
    ...(manage
      ? [
          {
            label: "Usuarios",
            value: summary.users,
            href: "/dashboard/gestion/usuarios",
            icon: UserCog,
          },
          {
            label: "Categorías",
            value: summary.categories,
            href: "/dashboard/gestion/categorias",
            icon: Tags,
          },
          {
            label: "Imágenes",
            value: summary.media,
            href: "/dashboard/gestion/media",
            icon: ImageIcon,
          },
        ]
      : []),
  ];

  const displayAvatar = previewAvatar ?? user.image ?? undefined;
  const avatarStatusIsError =
    avatarStatus.includes("no permitido") ||
    avatarStatus.includes("superar") ||
    avatarStatus.includes("No se pudo") ||
    avatarStatus.includes("No fue posible");

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        gap: 3,
      }}
    >
      <Box
        component="aside"
        aria-label="Información de cuenta"
        sx={{
          p: { xs: 2, sm: 3 },
          minWidth: 0,
          "& svg": { flexShrink: 0 },
          bgcolor: "background.paper",
          border: "1px solid #dde4df",
          borderRadius: 2,
          boxShadow: "0 8px 24px rgba(21,60,50,0.06)",
          display: "grid",
          gap: 2.5,
        }}
      >
        {!editing ? (
          <>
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
                    src={displayAvatar}
                    alt={`Avatar de ${user.name}`}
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
                    {user.name.slice(0, 1).toUpperCase()}
                  </Avatar>
                  <Box sx={{ position: "absolute", right: -4, bottom: -4 }}>
                    <ImageUploader
                      variant="avatar-icon"
                      showPreview={false}
                      kind="USER"
                      entityId={user.id}
                      disabled={savingAvatar}
                      onStatusChange={setAvatarStatus}
                      onUploaded={(url) => {
                        void saveQuickAvatar(url);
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
                    {user.name}
                  </Typography>
                  <Chip
                    size="small"
                    icon={<ShieldCheck size={14} aria-hidden="true" />}
                    label={roleLabels[user.role]}
                    sx={{
                      mt: 0.75,
                      bgcolor: "#fff1e7",
                      color: "#9a3f2c",
                      border: "1px solid #edb89e",
                    }}
                  />
                </Box>
              </Box>

              <MuiButton
                variant="outlined"
                startIcon={<Pencil size={17} aria-hidden="true" />}
                onClick={() => {
                  setAvatarStatus("");
                  setEditing(true);
                }}
                aria-expanded={editing}
                sx={{ minHeight: 44, borderColor: "#205948", color: "#205948" }}
              >
                Editar perfil
              </MuiButton>
            </Box>

            {avatarStatus && (
              <Alert
                severity={
                  avatarStatusIsError
                    ? "error"
                    : avatarStatus.includes("correctamente")
                      ? "success"
                      : "info"
                }
                role={avatarStatusIsError ? "alert" : "status"}
                sx={{ py: 0.25 }}
              >
                {avatarStatus}
              </Alert>
            )}

            <Box
              component="dl"
              sx={{
                m: 0,
                display: "grid",
                gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
                gap: 2,
              }}
            >
              <InfoItem label="Correo" icon={<Mail size={16} aria-hidden="true" />}>
                {user.email}
              </InfoItem>
              <InfoItem label="Miembro desde" icon={<CalendarDays size={16} aria-hidden="true" />}>
                {memberSince}
              </InfoItem>
              <InfoItem
                label="Última actualización"
                icon={<RefreshCw size={16} aria-hidden="true" />}
              >
                {updatedAt}
              </InfoItem>
              <InfoItem label="Último acceso" icon={<Clock size={16} aria-hidden="true" />}>
                {user.lastLoginAt ? (
                  <time dateTime={user.lastLoginAt} suppressHydrationWarning>
                    {new Intl.DateTimeFormat("es-CO", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "America/Bogota",
                    }).format(new Date(user.lastLoginAt))}
                  </time>
                ) : (
                  <EmptyValue />
                )}
              </InfoItem>
              <InfoItem label="Organización" icon={<Building2 size={16} aria-hidden="true" />}>
                {user.organization ? user.organization : <EmptyValue />}
              </InfoItem>
              <InfoItem label="Ciudad" icon={<MapPin size={16} aria-hidden="true" />}>
                {user.cityName ? user.cityName : <EmptyValue />}
              </InfoItem>
              <InfoItem label="Teléfono" icon={<Phone size={16} aria-hidden="true" />}>
                {user.phone ? user.phone : <EmptyValue />}
              </InfoItem>
              <InfoItem label="Sitio web" icon={<Globe size={16} aria-hidden="true" />}>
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
              </InfoItem>
              <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
                <Typography
                  component="dt"
                  variant="overline"
                  color="text.secondary"
                  sx={{ display: "block", mb: 0.5 }}
                >
                  Redes sociales
                </Typography>
                <Box component="dd" sx={{ m: 0 }}>
                  {normalizePlaceSocialLinks(user.socialLinks) ? (
                    <SocialLinksDisplay value={user.socialLinks} />
                  ) : (
                    <EmptyValue />
                  )}
                </Box>
              </Box>
              <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
                <Typography component="dt" variant="overline" color="text.secondary">
                  Biografía
                </Typography>
                <Typography
                  component="dd"
                  variant="body2"
                  color="text.secondary"
                  sx={{ m: 0, overflowWrap: "anywhere", lineHeight: 1.6 }}
                >
                  {user.bio ? user.bio : <EmptyValue />}
                </Typography>
              </Box>
            </Box>
          </>
        ) : (
          <ProfileForm
            id={user.id}
            name={user.name}
            role={user.role}
            image={previewAvatar ?? user.image}
            bio={user.bio}
            organization={user.organization}
            phone={user.phone}
            website={user.website}
            socialLinks={normalizePlaceSocialLinks(user.socialLinks)}
            cityId={user.cityId}
            cities={cities}
            autoFocusName
            onClose={() => {
              setPreviewAvatar(null);
              setEditing(false);
            }}
          />
        )}
      </Box>

      <Stats title="Mi actividad" cards={personal} />
      {management.length > 0 && <Stats title="Administración" cards={management} />}
    </Box>
  );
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

function InfoItem({
  label,
  icon,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography
        component="dt"
        variant="overline"
        color="text.secondary"
        sx={{ display: "block" }}
      >
        {label}
      </Typography>
      <Typography
        component="dd"
        sx={{
          m: 0,
          overflowWrap: "anywhere",
          display: "flex",
          alignItems: "center",
          gap: 1,
        }}
      >
        {icon}
        <span>{children}</span>
      </Typography>
    </Box>
  );
}

function Stats({
  title,
  cards,
}: {
  title: string;
  cards: { label: string; value: number; href?: string; icon: typeof Heart }[];
}) {
  return (
    <Box component="section" aria-label={title}>
      <Typography component="h2" variant="h6" sx={{ mb: 1.5, fontWeight: 800 }}>
        {title}
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns:
            cards.length === 1
              ? "1fr"
              : { xs: "repeat(2,minmax(0,1fr))", sm: "repeat(4,minmax(0,1fr))" },
          gap: 1.5,
        }}
      >
        {cards.map(({ label, value, icon: Icon, href }) => {
          const body = (
            <>
              <Icon aria-hidden size={20} />
              <Typography component="span" variant="body2" sx={{ overflowWrap: "anywhere" }}>
                {label}
              </Typography>
              <Typography
                component="strong"
                variant="h5"
                sx={{ fontWeight: 800, gridColumn: "2", fontVariantNumeric: "tabular-nums" }}
              >
                {value}
              </Typography>
            </>
          );
          const sx = {
            display: "grid",
            gridTemplateColumns: "20px minmax(0,1fr)",
            alignItems: "center",
            alignContent: "start",
            gap: 1,
            p: 1.5,
            bgcolor: "background.paper",
            border: "1px solid var(--cultura-border)",
            borderRadius: 1.5,
            color: "var(--cultura-forest)",
          };
          return href ? (
            <Box
              key={label}
              component={Link}
              href={href}
              sx={{
                ...sx,
                "&:hover": { borderColor: "secondary.main", bgcolor: "#edf4ef" },
                "& span": { textDecoration: "underline", textUnderlineOffset: 3 },
              }}
            >
              {body}
            </Box>
          ) : (
            <Box key={label} sx={sx}>
              {body}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
