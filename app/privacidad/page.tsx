import type { Metadata } from "next";
import { Paper, Stack, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";

export const metadata: Metadata = {
  title: "Privacidad",
  description: "Información sobre el tratamiento de datos y privacidad en Cultura Platform.",
  alternates: { canonical: "/privacidad" },
  openGraph: {
    title: "Privacidad",
    description: "Información sobre el tratamiento de datos y privacidad en Cultura Platform.",
  },
};

export default function PrivacyPage() {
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
          Privacidad
        </Typography>
        <Stack spacing={2} sx={{ color: "text.secondary", lineHeight: 1.7 }}>
          <Typography component="p">
            Los datos de cuenta, favoritos y publicaciones se almacenan y procesan en la instalación
            de la plataforma. Solo se exponen públicamente las publicaciones en estado publicado.
          </Typography>
          <Typography component="p">
            Cuando usas la búsqueda por ubicación actual, las coordenadas se solicitan únicamente
            con tu autorización del navegador para calcular lugares cercanos y no se almacenan en tu
            perfil.
          </Typography>
        </Stack>
      </Paper>
    </PageContainer>
  );
}
