import { Box, Link as MuiLink } from "@mui/material";
import { ArrowUpRight } from "lucide-react";
import { PageContainer } from "@/components/ui/page-container";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";

export function SiteFooter({ signedIn }: { signedIn: boolean; role?: string }) {
  const primaryLinks: [string, string][] = [
    ["/eventos", "Eventos"],
    ["/lugares", "Lugares"],
    ["/categorias", "Categorías"],
  ];
  const accountLink: [string, string] = signedIn
    ? ["/dashboard", "Mi cuenta"]
    : ["/login", "Ingresar"];

  return (
    <Box
      component="footer"
      sx={{
        bgcolor: "#153c32",
        color: "#e9f1eb",
        borderTop: "3px solid #ffad74",
      }}
    >
      <PageContainer sx={{ py: { xs: 3.5, md: 4 } }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 3,
            flexWrap: "wrap",
          }}
        >
          <Box>
            <Box component="strong" sx={{ display: "block", fontSize: "1.1rem" }}>
              Cultura Platform
            </Box>
            <Box component="p" sx={{ m: 0, mt: 0.5, color: "#bcd0c4", fontSize: "0.875rem" }}>
              Cultura cerca de ti.
            </Box>
          </Box>

          <Box
            component="nav"
            aria-label="Navegación del pie"
            sx={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: { xs: 1.5, sm: 2.5 },
            }}
          >
            {[...primaryLinks, accountLink].map(([href, text]) => (
              <MuiLink
                key={href}
                component={NextLinkAdapter}
                href={href}
                underline="hover"
                color="inherit"
                sx={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 0.5,
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                }}
              >
                {text}
                {href === accountLink[0] && <ArrowUpRight size={15} aria-hidden="true" />}
              </MuiLink>
            ))}
          </Box>
        </Box>

        <Box
          component="small"
          sx={{
            display: "flex",
            justifyContent: "space-between",
            gap: 2,
            flexWrap: "wrap",
            mt: 3,
            pt: 2,
            borderTop: "1px solid rgba(233, 241, 235, 0.18)",
            color: "#bcd0c4",
          }}
        >
          <span>© {new Date().getFullYear()} Cultura Platform</span>
          <span>
            <MuiLink
              component={NextLinkAdapter}
              href="/privacidad"
              color="inherit"
              underline="hover"
            >
              Privacidad
            </MuiLink>
            <Box component="span" sx={{ mx: 1 }} aria-hidden="true">
              ·
            </Box>
            <MuiLink component={NextLinkAdapter} href="/terminos" color="inherit" underline="hover">
              Términos
            </MuiLink>
          </span>
        </Box>
      </PageContainer>
    </Box>
  );
}
