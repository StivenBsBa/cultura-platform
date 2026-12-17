import { Box } from "@mui/material";
import { Button } from "@/components/ui/button";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";

export function PaginationNav({
  page,
  pages,
  label,
  href,
}: {
  page: number;
  pages: number;
  label: string;
  href: (targetPage: number) => string;
}) {
  if (pages <= 1 && page <= 1) return null;
  return (
    <Box
      component="nav"
      aria-label={label}
      sx={{
        mt: 3,
        display: "flex",
        gap: 2,
        alignItems: "center",
        justifyContent: "center",
        flexWrap: "wrap",
      }}
    >
      {page > 1 && (
        <Button
          variant="outline"
          component={NextLinkAdapter}
          href={href(Math.min(page - 1, pages || 1))}
        >
          Anterior
        </Button>
      )}
      {page <= pages && (
        <span style={{ fontVariantNumeric: "tabular-nums" }}>
          Página {page} de {pages}
        </span>
      )}
      {page < pages && (
        <Button variant="outline" component={NextLinkAdapter} href={href(page + 1)}>
          Siguiente
        </Button>
      )}
    </Box>
  );
}
