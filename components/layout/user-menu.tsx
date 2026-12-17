"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, Box, ButtonBase, Chip, Divider, Menu, MenuItem, Typography } from "@mui/material";
import { CalendarDays, ChevronDown, Heart, LogOut, MapPin, User } from "lucide-react";
import { signOut } from "next-auth/react";
import { formatRoleLabel } from "@/lib/utils/user-role";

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
  const canManageContent = ["CREATOR", "ADMIN"].includes(user.role);
  const item = (href: string, icon: React.ReactNode, label: string) => (
    <MenuItem
      component={Link}
      href={href}
      selected={pathname === href}
      onClick={close}
      sx={{
        gap: 1.25,
        py: 1,
        px: 2,
        fontSize: "0.92rem",
        fontWeight: 600,
        color: "var(--cultura-forest)",
        "&.Mui-selected": { bgcolor: "#edf4ef", fontWeight: 700 },
        "&.Mui-selected:hover": { bgcolor: "#dfeae4" },
      }}
    >
      {icon}
      <span>{label}</span>
    </MenuItem>
  );

  return (
    <>
      <ButtonBase
        type="button"
        aria-label={`Abrir menú de ${user.name}`}
        aria-controls={anchor ? "user-menu" : undefined}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: { xs: 0, sm: 0.85 },
          p: { xs: 0.25, sm: 0.4 },
          pr: { xs: 0.25, sm: 1.15 },
          borderRadius: 999,
          border: { xs: "none", sm: "1px solid rgba(255, 255, 255, 0.24)" },
          bgcolor: { xs: "transparent", sm: "rgba(255, 255, 255, 0.08)" },
          color: "var(--cultura-cream)",
          transition: "background-color 150ms ease, border-color 150ms ease",
          "&:hover": {
            bgcolor: "rgba(255, 255, 255, 0.16)",
            borderColor: "rgba(255, 173, 116, 0.55)",
          },
          "&:focus-visible": { outline: "3px solid #ffad74", outlineOffset: 2 },
        }}
      >
        <Avatar
          src={user.image ?? undefined}
          alt=""
          sx={{
            width: 34,
            height: 34,
            bgcolor: "var(--cultura-terracotta-soft)",
            color: "var(--cultura-forest)",
            fontWeight: 800,
            fontSize: "0.85rem",
            border: "2px solid rgba(255, 255, 255, 0.85)",
          }}
        >
          {initials}
        </Avatar>
        <Typography
          component="span"
          sx={{
            display: { xs: "none", md: "inline" },
            maxWidth: 136,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            fontSize: "0.875rem",
            fontWeight: 700,
            color: "inherit",
          }}
        >
          {user.name}
        </Typography>
        <Box
          component="span"
          aria-hidden="true"
          sx={{ display: { xs: "none", sm: "inline-flex" }, alignItems: "center" }}
        >
          <ChevronDown
            size={15}
            style={{
              transition: "transform 150ms ease",
              transform: anchor ? "rotate(180deg)" : "none",
            }}
          />
        </Box>
      </ButtonBase>

      <Menu
        id="user-menu"
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              minWidth: 256,
              maxWidth: "min(92vw, 300px)",
              borderRadius: 2.5,
              border: "1px solid #dde4df",
              boxShadow: "0 14px 36px rgba(21, 60, 50, 0.16)",
              overflow: "hidden",
            },
          },
        }}
      >
        <Box
          sx={{
            px: 2,
            py: 1.5,
            bgcolor: "#fafaf6",
            display: "flex",
            alignItems: "center",
            gap: 1.25,
          }}
        >
          <Avatar
            src={user.image ?? undefined}
            alt=""
            sx={{ width: 40, height: 40, bgcolor: "#dfeae4", color: "#205948", fontWeight: 800 }}
          >
            {initials}
          </Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              variant="body2"
              sx={{
                fontWeight: 800,
                color: "var(--cultura-forest)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {user.name}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: "block",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {user.email}
            </Typography>
            <Chip
              size="small"
              label={formatRoleLabel(user.role)}
              sx={{
                mt: 0.5,
                height: 20,
                fontSize: "0.7rem",
                fontWeight: 700,
                bgcolor: "#fff1e7",
                color: "#9a3f2c",
                border: "1px solid #edb89e",
              }}
            />
          </Box>
        </Box>
        <Divider />
        {item("/dashboard", <User size={16} aria-hidden="true" />, "Mi cuenta")}
        {canManageContent &&
          item(
            "/dashboard/gestion/eventos",
            <CalendarDays size={16} aria-hidden="true" />,
            "Mis eventos",
          )}
        {canManageContent &&
          item(
            "/dashboard/gestion/lugares",
            <MapPin size={16} aria-hidden="true" />,
            "Mis lugares",
          )}
        {item("/dashboard/favoritos", <Heart size={16} aria-hidden="true" />, "Favoritos")}
        <Divider />
        <MenuItem
          sx={{
            gap: 1.25,
            py: 1,
            px: 2,
            fontSize: "0.92rem",
            fontWeight: 600,
            color: "#9a3f2c",
            "&:hover": { bgcolor: "#fff3ee" },
          }}
          onClick={async () => {
            close();
            await signOut({ redirect: false });
            router.replace("/");
            router.refresh();
          }}
        >
          <LogOut size={16} aria-hidden="true" />
          <span>Cerrar sesión</span>
        </MenuItem>
      </Menu>
    </>
  );
}
