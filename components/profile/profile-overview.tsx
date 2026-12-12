"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar, Box, Button as MuiButton, Chip, Typography } from "@mui/material";
import {
  CalendarDays,
  CircleCheck,
  Heart,
  Mail,
  MapPin,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Tags,
  UserCog,
  Image as ImageIcon,
} from "lucide-react";
import { ProfileForm } from "./profile-form";

export type ProfileOverviewUser = {
  id: string;
  name: string;
  email: string;
  role: "USER" | "CREATOR" | "MODERATOR" | "ADMIN";
  image: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProfileOverviewSummary = {
  events: number;
  places: number;
  published: number;
  favorites: number;
  pending: number;
  users: number;
  categories: number;
  media: number;
};

const roleLabels = {
  ADMIN: "Administrador",
  CREATOR: "Creador",
  MODERATOR: "Moderador",
  USER: "Usuario",
} as const;

export function ProfileOverview({
  user,
  summary,
}: {
  user: ProfileOverviewUser;
  summary: ProfileOverviewSummary;
}) {
  const [editing, setEditing] = useState(false);
  const memberSince = new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeZone: "America/Bogota",
  }).format(new Date(user.createdAt));
  const updatedAt = new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeZone: "America/Bogota",
  }).format(new Date(user.updatedAt));

  const contentCards = [
    {
      label: "Eventos",
      value: summary.events,
      href: "/dashboard/gestion/eventos",
      icon: CalendarDays,
    },
    { label: "Lugares", value: summary.places, href: "/dashboard/gestion/lugares", icon: MapPin },
    {
      label: "Publicados",
      value: summary.published,
      href: "/dashboard/gestion/eventos",
      icon: CircleCheck,
    },
    { label: "Favoritos", value: summary.favorites, href: "/dashboard/favoritos", icon: Heart },
  ];
  const adminCards = [
    { label: "Usuarios", value: summary.users, href: "/dashboard/gestion/usuarios", icon: UserCog },
    {
      label: "Categorías",
      value: summary.categories,
      href: "/dashboard/gestion/categorias",
      icon: Tags,
    },
    { label: "Imágenes", value: summary.media, href: "/dashboard/gestion/media", icon: ImageIcon },
  ];

  const showAdmin = summary.users > 0 || summary.categories > 0 || summary.media > 0;

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", lg: "280px minmax(0,1fr)" },
        alignItems: "start",
        gap: 2.5,
      }}
    >
      <Box
        component="aside"
        aria-label="Información de cuenta"
        sx={{
          p: 2.5,
          bgcolor: "background.paper",
          border: "1px solid #dde4df",
          borderRadius: 1.5,
          boxShadow: "0 8px 24px rgba(21,60,50,0.05)",
        }}
      >
        <Box
          sx={{
            display: "grid",
            justifyItems: "center",
            pb: 2,
            mb: 2,
            borderBottom: "1px solid #edf0ed",
          }}
        >
          <Avatar
            src={user.image ?? undefined}
            alt={`Avatar de ${user.name}`}
            sx={{
              width: 112,
              height: 112,
              mb: 1.5,
              bgcolor: "#dfeae4",
              color: "#205948",
              fontWeight: 800,
            }}
          >
            {user.name.slice(0, 1).toUpperCase()}
          </Avatar>
          <Typography
            component="h2"
            sx={{
              m: 0,
              fontSize: "1.25rem",
              fontWeight: 800,
              textAlign: "center",
              overflowWrap: "anywhere",
            }}
          >
            {user.name}
          </Typography>
          <Chip
            size="small"
            icon={<ShieldCheck size={14} aria-hidden="true" />}
            label={roleLabels[user.role]}
            sx={{ mt: 1, bgcolor: "#fff1e7", color: "#9a3f2c", border: "1px solid #edb89e" }}
          />
        </Box>

        <Box component="dl" sx={{ m: 0 }}>
          <Typography component="dt" variant="overline" color="text.secondary">
            Correo
          </Typography>
          <Typography
            component="dd"
            sx={{
              m: "0 0 16px",
              overflowWrap: "anywhere",
              display: "flex",
              alignItems: "center",
              gap: 1,
            }}
          >
            <Mail size={16} aria-hidden="true" />
            {user.email}
          </Typography>
          <Typography component="dt" variant="overline" color="text.secondary">
            Miembro desde
          </Typography>
          <Typography
            component="dd"
            sx={{ m: "0 0 16px", display: "flex", alignItems: "center", gap: 1 }}
          >
            <CalendarDays size={16} aria-hidden="true" />
            {memberSince}
          </Typography>
          <Typography component="dt" variant="overline" color="text.secondary">
            Última actualización
          </Typography>
          <Typography
            component="dd"
            sx={{ m: "0 0 16px", display: "flex", alignItems: "center", gap: 1 }}
          >
            <RefreshCw size={16} aria-hidden="true" />
            {updatedAt}
          </Typography>
        </Box>

        <MuiButton
          variant="outlined"
          startIcon={<Pencil size={17} aria-hidden="true" />}
          onClick={() => setEditing((value) => !value)}
          aria-expanded={editing}
          sx={{ width: "100%", minHeight: 44, borderColor: "#205948", color: "#205948" }}
        >
          {editing ? "Cerrar edición" : "Editar perfil"}
        </MuiButton>
      </Box>

      <Box sx={{ minWidth: 0, display: "grid", gap: 2.5 }}>
        {editing && <ProfileForm id={user.id} name={user.name} image={user.image} />}

        <Box>
          <Typography component="h2" variant="h5" sx={{ mb: 1.5, fontWeight: 800 }}>
            Resumen
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "repeat(2,minmax(0,1fr))", sm: "repeat(4,minmax(0,1fr))" },
              gap: 1.5,
            }}
          >
            {contentCards.map(({ label, value, href, icon: Icon }) => (
              <Box
                component={Link}
                href={href}
                key={label}
                sx={{
                  p: 2,
                  minHeight: 112,
                  border: "1px solid #dde4df",
                  borderRadius: 1.5,
                  bgcolor: "background.paper",
                  boxShadow: "0 6px 18px rgba(21,60,50,0.05)",
                  color: "inherit",
                  textDecoration: "none",
                  display: "grid",
                  gridTemplateColumns: "44px minmax(0,1fr)",
                  alignItems: "center",
                  gap: 1,
                }}
              >
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    display: "grid",
                    placeItems: "center",
                    borderRadius: 1,
                    bgcolor: "#edf4ef",
                    color: "secondary.main",
                    gridRow: "1 / 3",
                  }}
                >
                  <Icon size={20} aria-hidden="true" />
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ alignSelf: "end" }}>
                  {label}
                </Typography>
                <Typography variant="h5" sx={{ fontWeight: 800, color: "secondary.main" }}>
                  {value}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>

        {showAdmin && (
          <Box>
            <Typography component="h2" variant="h6" sx={{ mb: 1.5, fontWeight: 800 }}>
              Administración
            </Typography>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "repeat(3,minmax(0,1fr))" },
                gap: 1.5,
              }}
            >
              {adminCards.map(({ label, value, href, icon: Icon }) => (
                <Box
                  component={Link}
                  href={href}
                  key={label}
                  sx={{
                    p: 1.5,
                    minHeight: 82,
                    border: "1px solid #dde4df",
                    borderRadius: 1.5,
                    bgcolor: "background.paper",
                    color: "inherit",
                    textDecoration: "none",
                    display: "flex",
                    alignItems: "center",
                    gap: 1.25,
                  }}
                >
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      display: "grid",
                      placeItems: "center",
                      borderRadius: 1,
                      bgcolor: "#edf4ef",
                      color: "secondary.main",
                      flex: "0 0 36px",
                    }}
                  >
                    <Icon size={18} aria-hidden="true" />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" color="text.secondary">
                      {label}
                    </Typography>
                    <Typography variant="h6" sx={{ fontWeight: 800, color: "secondary.main" }}>
                      {value}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        )}

        {summary.pending > 0 && (
          <Box
            component={Link}
            href="/dashboard/gestion/moderacion"
            sx={{
              p: 1.5,
              border: "1px solid #edb89e",
              borderRadius: 1.5,
              bgcolor: "#fff9f5",
              color: "#9a3f2c",
              textDecoration: "none",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Typography sx={{ fontWeight: 800 }}>Pendientes de revisión</Typography>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              {summary.pending}
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}
