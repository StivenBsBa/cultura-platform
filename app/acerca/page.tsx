import type { Metadata } from "next";
import { Paper, Stack, Typography } from "@mui/material";
import { Button } from "@/components/ui/button";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";
import { PageContainer } from "@/components/ui/page-container";

export const metadata: Metadata = {
  title: "Acerca",
  description:
    "Conoce el propósito de Cultura Platform para descubrir y compartir eventos, lugares y experiencias culturales.",
  alternates: { canonical: "/acerca" },
  openGraph: {
    title: "Acerca de Cultura Platform",
    description:
      "Conoce el propósito de Cultura Platform para descubrir y compartir eventos, lugares y experiencias culturales.",
  },
};

export default function AboutPage() {
  return (
    <PageContainer component="main">
      <Paper
        variant="outlined"
        sx={{
          maxWidth: 820,
          p: { xs: 2.5, sm: 4 },
          borderRadius: 2,
          borderColor: "#d9e1dc",
          bgcolor: "var(--cultura-surface)",
        }}
      >
        <Typography
          component="h1"
          variant="h3"
          sx={{
            fontFamily: "Georgia, serif",
            fontSize: "clamp(1.9rem, 4.5vw, 3rem)",
            fontWeight: 700,
            letterSpacing: "-.03em",
            mb: 2,
          }}
        >
          Acerca de Cultura Platform
        </Typography>
        <Stack spacing={2} sx={{ color: "text.secondary", lineHeight: 1.7 }}>
          <Typography component="p">
            Cultura Platform es una plataforma pensada para descubrir y difundir eventos, espacios
            culturales, patrimonio, naturaleza y expresiones comunitarias de cada ciudad.
          </Typography>
          <Typography component="p">
            Cualquier visitante puede explorar la agenda por fechas, temáticas y cercanía geográfica
            sin crear una cuenta. Al registrarse, puede guardar sus eventos y lugares favoritos; las
            cuentas de creadores publican directamente su programación en el catálogo público.
          </Typography>
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 3 }}>
          <Button component={NextLinkAdapter} href="/eventos">
            Explorar eventos
          </Button>
          <Button component={NextLinkAdapter} href="/lugares" variant="outline">
            Explorar lugares
          </Button>
          <Button component={NextLinkAdapter} href="/categorias" variant="outline">
            Ver categorías
          </Button>
        </Stack>
      </Paper>
    </PageContainer>
  );
}
