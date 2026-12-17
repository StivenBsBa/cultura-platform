import Link from "next/link";
import { Box, Chip, Divider, Paper, Typography } from "@mui/material";
import { ArrowRight } from "lucide-react";

type Category = {
  id: string;
  name: string;
  description: string;
  slug: string;
  scope: "EVENT" | "PLACE" | "BOTH";
  _count: { events: number; places: number };
};
const scopeLabel = { EVENT: "Evento", PLACE: "Lugar", BOTH: "Eventos y lugares" };

export function CategoryCards({
  categories,
  heading = "h2",
}: {
  categories: Category[];
  heading?: "h2" | "h3";
}) {
  const related = (category: Category) => category._count.events + category._count.places;
  return (
    <>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(3, minmax(0, 1fr))",
          },
          gap: 2.5,
        }}
      >
        {categories.map((category) => (
          <Link
            href={`/categorias/${category.slug}`}
            aria-label={`${category.name}, ${related(category)} ${related(category) === 1 ? "publicación" : "publicaciones"}`}
            key={category.id}
            style={{ textDecoration: "none", color: "inherit", minWidth: 0 }}
          >
            <Paper
              component="article"
              variant="outlined"
              sx={{
                minHeight: 160,
                height: "100%",
                overflowWrap: "anywhere",
                width: "100%",
                p: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                textAlign: "left",
                color: "text.primary",
                bgcolor: "background.paper",
                borderColor: "#d9e1dc",
                borderRadius: 2,
                cursor: "pointer",
                textDecoration: "none",
                overflow: "hidden",
                transition: "border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease",
                "&:hover": {
                  borderColor: "secondary.main",
                  boxShadow: 2,
                  transform: "translateY(-2px)",
                },
                "@media (prefers-reduced-motion: reduce)": {
                  transition: "none",
                  "&:hover": { transform: "none" },
                },
              }}
            >
              <Box
                sx={{
                  width: "100%",
                  p: 2.25,
                  display: "flex",
                  flexDirection: "column",
                  gap: 1.25,
                  flex: 1,
                }}
              >
                <Chip
                  label={scopeLabel[category.scope]}
                  size="small"
                  color="secondary"
                  variant="outlined"
                  sx={{ alignSelf: "flex-start" }}
                />
                <Typography component={heading} variant="h6" sx={{ m: 0, fontWeight: 700 }}>
                  {category.name}
                </Typography>
                {category.description && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      display: "-webkit-box",
                      overflow: "hidden",
                      WebkitBoxOrient: "vertical",
                      WebkitLineClamp: 2,
                    }}
                  >
                    {category.description}
                  </Typography>
                )}
              </Box>
              <Divider flexItem />
              <Box
                sx={{
                  width: "100%",
                  px: 2.25,
                  py: 1.5,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 1,
                }}
              >
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
                >
                  {related(category)} {related(category) === 1 ? "publicación" : "publicaciones"}
                </Typography>
                <ArrowRight size={18} aria-hidden="true" />
              </Box>
            </Paper>
          </Link>
        ))}
      </Box>
      {categories.length === 0 && (
        <Paper
          component="p"
          role="status"
          variant="outlined"
          sx={{ p: 3, m: 0, textAlign: "center", color: "text.secondary", borderColor: "#d9e1dc" }}
        >
          No hay categorías que coincidan con tu búsqueda.
        </Paper>
      )}
    </>
  );
}
