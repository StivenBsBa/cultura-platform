"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Box, Link as MuiLink } from "@mui/material";
import { UserMenu } from "./user-menu";
import { Button } from "@/components/ui/button";

type User = { name: string; email: string; role: string; image?: string | null };
const links = [
  { href: "/", label: "Inicio" },
  { href: "/eventos", label: "Eventos" },
  { href: "/lugares", label: "Lugares" },
  { href: "/categorias", label: "Categorías" },
];

export function PrimaryNav({ user }: { user: User | null }) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        "@media (max-width:999px)": { display: "contents" },
      }}
    >
      <Box
        component="nav"
        aria-label="Navegación principal"
        sx={{
          display: "flex",
          gap: 0.5,
          alignItems: "center",
          "@media (max-width:999px)": {
            order: 2,
            width: "100%",
            justifyContent: "space-between",
            gap: 0,
          },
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
              px: 1.5,
              "@media (max-width:520px)": { px: 0.5, fontSize: "clamp(0.8rem,3.6vw,0.95rem)" },
              py: 1.25,
              color: "#e9f1eb",
              whiteSpace: "nowrap",
              "&[aria-current='page']": { bgcolor: "#245548", boxShadow: "inset 0 -3px #ffad74" },
              "&:hover": { bgcolor: "#1d5143" },
            }}
          >
            {link.label}
          </MuiLink>
        ))}
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        {user ? (
          <UserMenu user={user} />
        ) : (
          <>
            <MuiLink
              component={Link}
              href="/login"
              aria-current={isActive("/login") ? "page" : undefined}
              underline="none"
              sx={{
                px: 0.5,
                fontSize: "0.9rem",
                py: 1.25,
                color: "#e9f1eb",
                whiteSpace: "nowrap",
                "&[aria-current='page']": { bgcolor: "#1d5143" },
              }}
            >
              Ingresar
            </MuiLink>
            <Button
              component={Link}
              href="/registro"
              sx={{
                minHeight: 44,
                px: 1.5,
                bgcolor: "#ffbc8a",
                color: "#153c32",
                "&:hover": { bgcolor: "#ffd3b3" },
                "@media(max-width:360px)": { px: 1, fontSize: "0.8rem" },
              }}
              aria-current={isActive("/registro") ? "page" : undefined}
            >
              Registrarse
            </Button>
          </>
        )}
      </Box>
    </Box>
  );
}
