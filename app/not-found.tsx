import { Box, Paper, Stack, Typography } from "@mui/material";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";
import { PageContainer } from "@/components/ui/page-container";

export default function NotFound() {
  return (
    <PageContainer component="main">
      <Paper
        variant="outlined"
        sx={{
          maxWidth: 680,
          mx: "auto",
          p: { xs: 3, sm: 5 },
          textAlign: "center",
          borderRadius: 2.5,
          borderColor: "#d9e1dc",
          bgcolor: "var(--cultura-surface)",
        }}
      >
        <Box
          sx={{
            width: 56,
            height: 56,
            mx: "auto",
            mb: 2,
            borderRadius: "50%",
            bgcolor: "var(--cultura-mint)",
            color: "var(--cultura-forest)",
            display: "grid",
            placeItems: "center",
          }}
        >
          <Compass size={28} aria-hidden="true" />
        </Box>
        <Typography
          variant="overline"
          sx={{ color: "primary.main", fontWeight: 800, letterSpacing: "0.1em" }}
        >
          Error 404
        </Typography>
        <Typography
          component="h1"
          variant="h3"
          sx={{
            fontFamily: "Georgia, serif",
            fontSize: "clamp(1.85rem, 4vw, 2.75rem)",
            fontWeight: 700,
            mt: 0.5,
            mb: 1.5,
          }}
        >
          No encontramos esta página
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          El contenido que buscas puede haber sido retirado, cambiado de dirección o no existir en
          el catálogo público.
        </Typography>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{ justifyContent: "center" }}
        >
          <Button component={NextLinkAdapter} href="/">
            Ir al inicio
          </Button>
          <Button component={NextLinkAdapter} href="/eventos" variant="outline">
            Explorar eventos
          </Button>
          <Button component={NextLinkAdapter} href="/lugares" variant="outline">
            Explorar lugares
          </Button>
        </Stack>
      </Paper>
    </PageContainer>
  );
}
