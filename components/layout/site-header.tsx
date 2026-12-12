import { Box, Link as MuiLink } from "@mui/material";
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
        bgcolor: "#153c32",
        color: "#f8f4ea",
        borderBottom: "1px solid #2b5b4c",
      }}
    >
      <PageContainer
        sx={{
          minHeight: 72,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 2,
          "@media (max-width:999px)": {
            minHeight: 64,

            gap: 0.5,
            pt: 1,
            flexWrap: "wrap",
          },
        }}
      >
        <MuiLink
          component={NextLinkAdapter}
          href="/"
          underline="none"
          sx={{
            fontWeight: 800,
            fontSize: "1.35rem",
            lineHeight: 1.1,
            "@media (max-width:520px)": { fontSize: "1rem", maxWidth: 90 },
            color: "inherit",
          }}
        >
          Cultura Platform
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
