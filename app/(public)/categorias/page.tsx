import type { Metadata } from "next";
import { CatalogPageHeader } from "@/components/public/catalog-page-header";
import { CategoryCards } from "@/components/public/category-cards";
import { CategoryFilters } from "@/components/public/category-filters";
import { categoryService } from "@/lib/services/category.service";
import { Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { searchMatchesAll } from "@/lib/utils/search";

export const metadata: Metadata = {
  title: "Categorías",
  description:
    "Explora las temáticas culturales de Cultura Platform: artes, música, teatro, museos, patrimonio, naturaleza, gastronomía y más.",
  alternates: { canonical: "/categorias" },
  openGraph: {
    title: "Categorías",
    description:
      "Explora las temáticas culturales de Cultura Platform: artes, música, teatro, museos, patrimonio, naturaleza, gastronomía y más.",
  },
};

type CategoriesSearchParams = {
  q?: string;
  scope?: "EVENT" | "PLACE" | "BOTH";
};

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<CategoriesSearchParams>;
}) {
  const categories = await categoryService.list();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const scope = ["EVENT", "PLACE", "BOTH"].includes(params.scope ?? "") ? params.scope : undefined;
  const filtered = categories.filter((category) => {
    const matchesQuery =
      !query || searchMatchesAll([category.name, category.description, category.slug], query);
    const matchesScope =
      !scope || category.scope === scope || (scope !== "BOTH" && category.scope === "BOTH");
    return matchesQuery && matchesScope;
  });

  return (
    <PageContainer component="main">
      <CatalogPageHeader
        title="Categorías"
        description="Explora eventos y lugares por temática cultural o tipo de experiencia."
      />

      <CategoryFilters initialQuery={query} initialScope={scope} />

      <Typography
        component="p"
        role="status"
        variant="body2"
        color="text.secondary"
        sx={{ mb: 2, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
      >
        {filtered.length} {filtered.length === 1 ? "categoría" : "categorías"}
      </Typography>
      <CategoryCards categories={filtered} />
    </PageContainer>
  );
}
