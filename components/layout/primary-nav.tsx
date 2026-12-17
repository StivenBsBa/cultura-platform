"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Box, Divider, Drawer, IconButton, Link as MuiLink, Typography } from "@mui/material";
import {
  CalendarDays,
  Compass,
  House,
  LogIn,
  MapPin,
  Menu as MenuIcon,
  Tags,
  User,
  X,
} from "lucide-react";
import { UserMenu } from "./user-menu";

type UserAccount = { name: string; email: string; role: string; image?: string | null };

const links = [
  { href: "/", label: "Inicio", icon: House },
  { href: "/eventos", label: "Eventos", icon: CalendarDays },
  { href: "/lugares", label: "Lugares", icon: MapPin },
  { href: "/categorias", label: "Categorías", icon: Tags },
];

export function PrimaryNav({ user }: { user: UserAccount | null }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: { xs: 1, sm: 1.5 },
        flexShrink: 0,
      }}
    >
      <Box
        component="nav"
        aria-label="Navegación principal"
        sx={{
          display: "flex",
          gap: 0.5,
          alignItems: "center",
          "@media (max-width:999px)": { display: "none" },
        }}
      >
        {links.map((link) => (
          <MuiLink
            component={Link}
            key={link.href}
            href={link.href}
            aria-current={isActive(link.href) ? "page" : undefined}
            underline="none"
            sx={{
              px: 1.75,
              py: 1,
              borderRadius: 1.5,
              fontSize: "0.94rem",
              fontWeight: 600,
              color: "var(--cultura-mint)",
              whiteSpace: "nowrap",
              transition: "background-color 150ms ease, color 150ms ease",
              "&[aria-current='page']": {
                bgcolor: "rgba(255, 255, 255, 0.12)",
                color: "#ffffff",
                fontWeight: 700,
                boxShadow: "inset 0 -3px 0 var(--cultura-terracotta-light)",
              },
              "&:hover": { bgcolor: "rgba(255, 255, 255, 0.08)", color: "#ffffff" },
            }}
          >
            {link.label}
          </MuiLink>
        ))}
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        {user ? (
          <UserMenu user={user} />
        ) : (
          <MuiLink
            component={Link}
            href="/login"
            aria-current={isActive("/login") ? "page" : undefined}
            underline="none"
            sx={{
              minHeight: 40,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 0.65,
              px: { xs: 1.35, sm: 2 },
              borderRadius: 999,
              bgcolor: "var(--cultura-terracotta-soft)",
              color: "var(--cultura-forest)",
              fontWeight: 700,
              fontSize: "0.88rem",
              whiteSpace: "nowrap",
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.14)",
              transition: "background-color 150ms ease",
              "&:hover": { bgcolor: "#ffd3b3", color: "var(--cultura-forest)" },
              "@media(max-width:360px)": { px: 1.1, fontSize: "0.82rem" },
            }}
          >
            <LogIn size={15} aria-hidden="true" />
            <span>Ingresar</span>
          </MuiLink>
        )}

        <IconButton
          type="button"
          aria-label="Abrir navegación"
          aria-expanded={drawerOpen}
          aria-controls="mobile-primary-nav"
          onClick={() => setDrawerOpen(true)}
          sx={{
            display: "none",
            "@media (max-width:999px)": { display: "inline-flex" },
            width: 38,
            height: 38,
            color: "var(--cultura-cream)",
            borderRadius: 1.5,
            border: "1px solid rgba(255, 255, 255, 0.2)",
            bgcolor: "rgba(255, 255, 255, 0.07)",
            "&:hover": { bgcolor: "rgba(255, 255, 255, 0.16)" },
            "&:focus-visible": { outline: "3px solid #ffad74", outlineOffset: 2 },
          }}
        >
          <MenuIcon size={20} aria-hidden="true" />
        </IconButton>
      </Box>

      <Drawer
        anchor="right"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        slotProps={{
          paper: {
            id: "mobile-primary-nav",
            sx: {
              width: "min(84vw, 310px)",
              bgcolor: "var(--cultura-forest)",
              color: "var(--cultura-cream)",
              display: "flex",
              flexDirection: "column",
            },
          },
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            px: 2,
            py: 1.75,
            borderBottom: "1px solid rgba(255, 255, 255, 0.12)",
          }}
        >
          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
            <Box
              component="span"
              aria-hidden="true"
              sx={{
                width: 30,
                height: 30,
                borderRadius: 1.25,
                display: "inline-grid",
                placeItems: "center",
                bgcolor: "rgba(255, 173, 116, 0.16)",
                border: "1px solid rgba(255, 173, 116, 0.42)",
                color: "var(--cultura-terracotta-light)",
              }}
            >
              <Compass size={16} />
            </Box>
            <Typography sx={{ fontFamily: "Georgia, serif", fontWeight: 800, fontSize: "1.05rem" }}>
              Cultura Platform
            </Typography>
          </Box>
          <IconButton
            type="button"
            aria-label="Cerrar navegación"
            onClick={() => setDrawerOpen(false)}
            sx={{
              color: "var(--cultura-cream)",
              "&:hover": { bgcolor: "rgba(255, 255, 255, 0.12)" },
            }}
          >
            <X size={20} aria-hidden="true" />
          </IconButton>
        </Box>

        <Box
          component="nav"
          aria-label="Navegación principal móvil"
          sx={{ display: "grid", gap: 0.75, p: 2 }}
        >
          {links.map((link) => {
            const Icon = link.icon;
            return (
              <MuiLink
                component={Link}
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                underline="none"
                onClick={() => setDrawerOpen(false)}
                sx={{
                  minHeight: 48,
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  px: 1.75,
                  borderRadius: 1.75,
                  fontWeight: 700,
                  fontSize: "0.98rem",
                  color: "var(--cultura-mint)",
                  "&[aria-current='page']": {
                    bgcolor: "rgba(255, 255, 255, 0.14)",
                    color: "#ffffff",
                    boxShadow: "inset 3px 0 0 var(--cultura-terracotta-light)",
                  },
                  "&:hover": { bgcolor: "rgba(255, 255, 255, 0.08)", color: "#ffffff" },
                }}
              >
                <Icon size={19} aria-hidden="true" />
                <span>{link.label}</span>
              </MuiLink>
            );
          })}
        </Box>

        <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.12)", mt: "auto" }} />

        <Box sx={{ p: 2 }}>
          {user ? (
            <MuiLink
              component={Link}
              href="/dashboard"
              underline="none"
              onClick={() => setDrawerOpen(false)}
              sx={{
                minHeight: 46,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
                borderRadius: 999,
                bgcolor: "rgba(255, 255, 255, 0.12)",
                color: "#ffffff",
                fontWeight: 700,
                "&:hover": { bgcolor: "rgba(255, 255, 255, 0.2)" },
              }}
            >
              <User size={17} aria-hidden="true" />
              <span>Mi cuenta</span>
            </MuiLink>
          ) : (
            <MuiLink
              component={Link}
              href="/login"
              underline="none"
              onClick={() => setDrawerOpen(false)}
              sx={{
                minHeight: 46,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
                borderRadius: 999,
                bgcolor: "var(--cultura-terracotta-soft)",
                color: "var(--cultura-forest)",
                fontWeight: 700,
                "&:hover": { bgcolor: "#ffd3b3" },
              }}
            >
              <LogIn size={17} aria-hidden="true" />
              <span>Ingresar</span>
            </MuiLink>
          )}
        </Box>
      </Drawer>
    </Box>
  );
}
