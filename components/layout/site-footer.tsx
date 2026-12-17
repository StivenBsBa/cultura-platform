import { Box, Link as MuiLink, Typography } from "@mui/material";
import { Compass } from "lucide-react";
import { PageContainer } from "@/components/ui/page-container";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";

export function SiteFooter({ signedIn }: { signedIn: boolean }) {
  const exploreLinks: [string, string][] = [
    ["/eventos", "Eventos"],
    ["/lugares", "Lugares"],
    ["/categorias", "Categorías"],
  ];
  const accountLink: [string, string] = signedIn
    ? ["/dashboard", "Mi cuenta"]
    : ["/login", "Ingresar"];
  const infoLinks: [string, string][] = [
    ["/acerca", "Acerca"],
    ["/privacidad", "Privacidad"],
    ["/terminos", "Términos"],
  ];

  const linkSx = {
    display: "inline-flex",
    alignItems: "center",
    width: "fit-content",
    color: "#e9f1eb",
    fontWeight: 600,
    fontSize: "0.92rem",
    transition: "color 150ms ease",
    "&:hover": { color: "var(--cultura-terracotta-light)" },
  } as const;

  return (
    <Box
      component="footer"
      sx={{
        background: "linear-gradient(180deg, var(--cultura-forest) 0%, #0f2c24 100%)",
        color: "#e9f1eb",
        borderTop: "3px solid var(--cultura-terracotta-light)",
      }}
    >
      <PageContainer sx={{ py: { xs: 4, md: 4.5 } }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              sm: "repeat(2, minmax(0, 1fr))",
              md: "minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr)",
            },
            gap: { xs: 3, md: 4 },
            alignItems: "start",
          }}
        >
          <Box sx={{ gridColumn: { sm: "1 / -1", md: "auto" }, maxWidth: 420 }}>
            <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1.1 }}>
              <Box
                component="span"
                aria-hidden="true"
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: 1.5,
                  display: "inline-grid",
                  placeItems: "center",
                  bgcolor: "rgba(255, 173, 116, 0.16)",
                  border: "1px solid rgba(255, 173, 116, 0.4)",
                  color: "var(--cultura-terracotta-light)",
                  flexShrink: 0,
                }}
              >
                <Compass size={17} />
              </Box>
              <Typography
                component="strong"
                sx={{
                  fontFamily: "Georgia, serif",
                  fontSize: "1.18rem",
                  fontWeight: 800,
                  color: "var(--cultura-cream)",
                }}
              >
                Cultura Platform
              </Typography>
            </Box>
            <Typography
              component="p"
              variant="body2"
              sx={{ m: 0, mt: 1.25, color: "#c2d5c9", lineHeight: 1.6 }}
            >
              Agenda cultural y directorio de espacios patrimoniales, museos, naturaleza y
              expresiones comunitarias cerca de ti.
            </Typography>
          </Box>

          <Box
            component="nav"
            aria-label="Navegación del pie"
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
              gap: { xs: 3, md: 4 },
              gridColumn: { sm: "1 / -1", md: "span 2" },
            }}
          >
            <Box>
              <Typography
                component="p"
                variant="overline"
                sx={{
                  m: 0,
                  mb: 1,
                  color: "var(--cultura-terracotta-light)",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                }}
              >
                Explorar
              </Typography>
              <Box sx={{ display: "grid", gap: 0.9 }}>
                {exploreLinks.map(([href, text]) => (
                  <MuiLink
                    key={href}
                    component={NextLinkAdapter}
                    href={href}
                    underline="hover"
                    sx={linkSx}
                  >
                    {text}
                  </MuiLink>
                ))}
              </Box>
            </Box>

            <Box>
              <Typography
                component="p"
                variant="overline"
                sx={{
                  m: 0,
                  mb: 1,
                  color: "var(--cultura-terracotta-light)",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                }}
              >
                Plataforma
              </Typography>
              <Box sx={{ display: "grid", gap: 0.9 }}>
                {[accountLink, ...infoLinks].map(([href, text]) => (
                  <MuiLink
                    key={href}
                    component={NextLinkAdapter}
                    href={href}
                    underline="hover"
                    sx={linkSx}
                  >
                    {text}
                  </MuiLink>
                ))}
              </Box>
            </Box>
          </Box>
        </Box>

        <Box
          component="small"
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 1.5,
            flexWrap: "wrap",
            mt: 3.5,
            pt: 2,
            borderTop: "1px solid rgba(233, 241, 235, 0.16)",
            color: "#b7ccc0",
            fontSize: "0.82rem",
          }}
        >
          <span>© {new Date().getFullYear()} Cultura Platform · Cultura cerca de ti.</span>
          <span>Colombia · Horario America/Bogota</span>
        </Box>
      </PageContainer>
    </Box>
  );
}
