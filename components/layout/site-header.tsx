import { Box, Link as MuiLink } from "@mui/material";
import { Compass } from "lucide-react";
import { userRepository } from "@/lib/repositories/user.repository";
import { PrimaryNav } from "./primary-nav";
import { PageContainer } from "@/components/ui/page-container";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";

export async function SiteHeader({ userId }: { userId?: string }) {
  const user = userId ? await userRepository.findPublicById(userId) : null;
  return (
    <Box
      component="header"
      sx={{
        position: "sticky",
        top: 0,
        zIndex: 20,
        background: "linear-gradient(180deg, #174337 0%, var(--cultura-forest) 100%)",
        color: "var(--cultura-cream)",
        borderBottom: "1px solid rgba(255, 255, 255, 0.12)",
        boxShadow: "0 4px 18px rgba(10, 32, 26, 0.16)",
      }}
    >
      <PageContainer
        sx={{
          minHeight: 72,
          py: 0,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 2,
          "@media (max-width:999px)": {
            minHeight: 64,
            gap: 1,
          },
        }}
      >
        <MuiLink
          component={NextLinkAdapter}
          href="/"
          underline="none"
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: { xs: 0.75, sm: 1.1 },
            fontFamily: "Georgia, serif",
            fontWeight: 800,
            fontSize: { xs: "clamp(0.88rem, 4.1vw, 1.05rem)", sm: "1.28rem" },
            letterSpacing: "-0.02em",
            lineHeight: 1.1,
            whiteSpace: "nowrap",
            minWidth: 0,
            overflow: "hidden",
            color: "var(--cultura-cream)",
            "&:hover": { color: "#ffffff" },
          }}
        >
          <Box
            component="span"
            aria-hidden="true"
            sx={{
              width: { xs: 28, sm: 34 },
              height: { xs: 28, sm: 34 },
              borderRadius: 1.25,
              display: "inline-grid",
              placeItems: "center",
              bgcolor: "rgba(255, 173, 116, 0.16)",
              border: "1px solid rgba(255, 173, 116, 0.42)",
              color: "var(--cultura-terracotta-light)",
              flexShrink: 0,
            }}
          >
            <Compass size={16} />
          </Box>
          <Box
            component="span"
            sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          >
            Cultura Platform
          </Box>
        </MuiLink>
        <PrimaryNav
          user={
            user ? { name: user.name, email: user.email, role: user.role, image: user.image } : null
          }
        />
      </PageContainer>
    </Box>
  );
}
