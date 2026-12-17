"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Box, Drawer, IconButton, Typography } from "@mui/material";
import {
  CalendarDays,
  ChevronDown,
  Heart,
  House,
  Image,
  MapPin,
  PanelLeft,
  Tags,
  UserCog,
  UserRound,
  X,
} from "lucide-react";
import styles from "./dashboard-shell.module.css";

export function DashboardShell({ role, children }: { role: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = role === "ADMIN";
  const canCreate = isAdmin || role === "CREATOR";

  const accountLinks = [
    { href: "/dashboard/perfil", label: "Mi perfil", icon: UserRound },
    { href: "/dashboard/favoritos", label: "Favoritos", icon: Heart },
  ];
  const managementLinks = [
    ...(canCreate
      ? [
          { href: "/dashboard/gestion/eventos", label: "Eventos", icon: CalendarDays },
          { href: "/dashboard/gestion/lugares", label: "Lugares", icon: MapPin },
        ]
      : []),
    ...(isAdmin
      ? [
          { href: "/dashboard/gestion/usuarios", label: "Usuarios", icon: UserCog },
          { href: "/dashboard/gestion/categorias", label: "Categorías", icon: Tags },
        ]
      : []),
    ...(canCreate ? [{ href: "/dashboard/gestion/media", label: "Imágenes", icon: Image }] : []),
  ];

  const isActive = (href: string) =>
    href === "/dashboard"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  const activeLabel =
    [...accountLinks, ...managementLinks].find((link) => isActive(link.href))?.label ?? "Mi cuenta";

  const renderLinks = (onSelect?: () => void, ariaLabel = "Navegación del Dashboard") => (
    <>
      <nav aria-label={ariaLabel}>
        <p className={styles.groupLabel}>Mi cuenta</p>
        {accountLinks.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              className={styles.link}
              data-active={isActive(link.href) ? "true" : undefined}
              aria-current={isActive(link.href) ? "page" : undefined}
              href={link.href}
              key={link.href}
              onClick={onSelect}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{link.label}</span>
            </Link>
          );
        })}
        {managementLinks.length > 0 && (
          <>
            <p className={styles.groupLabel}>Gestión</p>
            {managementLinks.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  className={styles.link}
                  data-active={isActive(link.href) ? "true" : undefined}
                  aria-current={isActive(link.href) ? "page" : undefined}
                  href={link.href}
                  key={link.href}
                  onClick={onSelect}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </>
        )}
      </nav>
      <Link className={styles.publicLink} href="/" onClick={onSelect}>
        <House size={18} aria-hidden="true" />
        Ver sitio público
      </Link>
    </>
  );

  return (
    <div className={styles.shell}>
      <div className={styles.mobileBar}>
        <button
          type="button"
          className={styles.mobileMenuButton}
          aria-label="Abrir menú del panel"
          aria-expanded={mobileOpen}
          aria-controls="dashboard-mobile-drawer"
          onClick={() => setMobileOpen(true)}
        >
          <PanelLeft size={18} aria-hidden="true" />
          <span>{activeLabel}</span>
          <ChevronDown size={15} aria-hidden="true" />
        </button>
        <Link className={styles.mobilePublicLink} href="/">
          <House size={16} aria-hidden="true" />
          <span>Ver sitio público</span>
        </Link>
      </div>

      <Drawer
        anchor="left"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        slotProps={{
          paper: {
            id: "dashboard-mobile-drawer",
            sx: {
              width: "min(84vw, 290px)",
              bgcolor: "var(--cultura-surface)",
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
            py: 1.5,
            borderBottom: "1px solid var(--cultura-border)",
          }}
        >
          <Typography
            component="span"
            sx={{ fontWeight: 800, color: "var(--cultura-forest)", fontSize: "1rem" }}
          >
            Panel de cuenta
          </Typography>
          <IconButton
            type="button"
            aria-label="Cerrar menú del panel"
            onClick={() => setMobileOpen(false)}
            size="small"
            sx={{ color: "var(--cultura-forest)" }}
          >
            <X size={20} aria-hidden="true" />
          </IconButton>
        </Box>
        <Box
          sx={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            p: 1.75,
            overflowY: "auto",
            "& nav": { display: "flex", flexDirection: "column", gap: "4px" },
          }}
        >
          {renderLinks(() => setMobileOpen(false), "Navegación del Dashboard móvil")}
        </Box>
      </Drawer>

      <aside className={styles.sidebar}>{renderLinks()}</aside>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
