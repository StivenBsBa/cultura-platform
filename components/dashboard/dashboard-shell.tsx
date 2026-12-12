"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  FolderKanban,
  Heart,
  Image,
  MapPin,
  ShieldCheck,
  Tags,
  UserCog,
  UserRound,
} from "lucide-react";
import styles from "./dashboard-shell.module.css";

export function DashboardShell({ role, children }: { role: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = role === "ADMIN";
  const canModerate = isAdmin || role === "MODERATOR";
  const canCreate = isAdmin || role === "MODERATOR" || role === "CREATOR";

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
    ...(canModerate
      ? [{ href: "/dashboard/gestion/moderacion", label: "Moderación", icon: ShieldCheck }]
      : []),
    ...(isAdmin
      ? [
          { href: "/dashboard/gestion/usuarios", label: "Usuarios", icon: UserCog },
          { href: "/dashboard/gestion/categorias", label: "Categorías", icon: Tags },
          { href: "/dashboard/gestion/media", label: "Imágenes", icon: Image },
        ]
      : []),
  ];

  const isActive = (href: string) =>
    href === "/dashboard"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <nav aria-label="Navegación del Dashboard">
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
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </>
          )}
        </nav>
        <Link className={styles.publicLink} href="/">
          <FolderKanban size={18} aria-hidden="true" />
          Ver sitio público
        </Link>
      </aside>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
