import type { Metadata } from "next";
import { Paper, Stack, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";

export const metadata: Metadata = {
  title: "Términos de uso",
  description: "Condiciones generales de uso y publicación de contenido en Cultura Platform.",
  alternates: { canonical: "/terminos" },
  openGraph: {
    title: "Términos de uso",
    description: "Condiciones generales de uso y publicación de contenido en Cultura Platform.",
  },
};

export default function TermsPage() {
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
          Términos de uso
        </Typography>
        <Stack spacing={2} sx={{ color: "text.secondary", lineHeight: 1.7 }}>
          <Typography component="p">
            Usa Cultura Platform para consultar y publicar información cultural veraz, respetuosa y
            actualizada sobre eventos, espacios y actividades abiertas a la comunidad.
          </Typography>
          <Typography component="p">
            Las publicaciones realizadas por cuentas creadoras se publican de forma directa y pueden
            ser retiradas por administración cuando incumplan estas pautas o contengan información
            inexacta.
          </Typography>
        </Stack>
      </Paper>
    </PageContainer>
  );
}
