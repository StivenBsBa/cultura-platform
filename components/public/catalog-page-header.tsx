import { Box, Typography } from "@mui/material";

export function CatalogPageHeader({ title, description }: { title: string; description: string }) {
  return (
    <Box component="header" sx={{ mb: 3 }}>
      <Typography
        component="h1"
        variant="h3"
        sx={{
          mb: 1,
          fontWeight: 700,
          fontFamily: "Georgia, serif",
          fontSize: "clamp(2rem, 5vw, 3.4rem)",
          letterSpacing: "-.035em",
          color: "var(--cultura-forest)",
        }}
      >
        {title}
      </Typography>
      <Typography component="p" color="text.secondary" sx={{ m: 0, maxWidth: "62ch" }}>
        {description}
      </Typography>
    </Box>
  );
}
