"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, IconButton, Menu, MenuItem } from "@mui/material";
import { LogOut, Heart, User, CalendarDays, MapPin } from "lucide-react";
import { signOut } from "next-auth/react";

export function UserMenu({
  user,
}: {
  user: { name: string; email: string; role: string; image?: string | null };
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const close = () => setAnchor(null);
  const canManageContent = ["CREATOR", "MODERATOR", "ADMIN"].includes(user.role);
  const item = (href: string, icon: React.ReactNode, label: string) => (
    <MenuItem
      component={Link}
      href={href}
      selected={pathname === href}
      onClick={close}
      sx={{ gap: 1 }}
    >
      {icon}
      <span>{label}</span>
    </MenuItem>
  );

  return (
    <>
      <IconButton
        type="button"
        aria-label={`Abrir menú de ${user.name}`}
        aria-controls={anchor ? "user-menu" : undefined}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{
          p: 0.5,
          border: "2px solid #f8f4ea",
          bgcolor: "#fff",
          "&:hover": { bgcolor: "#f4f7f5" },
          "&:focus-visible": { outline: "3px solid #ffad74", outlineOffset: 2 },
        }}
      >
        <Avatar
          src={user.image ?? undefined}
          alt=""
          sx={{ width: 36, height: 36, bgcolor: "secondary.main" }}
        >
          {initials}
        </Avatar>
      </IconButton>
      <Menu
        id="user-menu"
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        slotProps={{ paper: { sx: { minWidth: 230 } } }}
      >
        {item("/dashboard", <User size={16} />, "Mi cuenta")}
        {canManageContent &&
          item("/dashboard/gestion/eventos", <CalendarDays size={16} />, "Mis eventos")}
        {canManageContent &&
          item("/dashboard/gestion/lugares", <MapPin size={16} />, "Mis lugares")}
        {item("/dashboard/favoritos", <Heart size={16} />, "Favoritos")}
        <MenuItem
          sx={{ gap: 1 }}
          onClick={async () => {
            close();
            await signOut({ redirect: false });
            router.replace("/");
            router.refresh();
          }}
        >
          <LogOut size={16} />
          <span>Cerrar sesión</span>
        </MenuItem>
      </Menu>
    </>
  );
}
