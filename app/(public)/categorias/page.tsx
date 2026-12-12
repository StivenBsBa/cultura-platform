import { CategoryCards } from "@/components/public/category-cards";
import { CategoryFilters } from "@/components/public/category-filters";
import { categoryService } from "@/lib/services/category.service";
import { Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { searchMatches } from "@/lib/utils/search";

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
      !query || searchMatches(category.name, query) || searchMatches(category.description, query);
    const matchesScope =
      !scope || category.scope === scope || (scope !== "BOTH" && category.scope === "BOTH");
    return matchesQuery && matchesScope;
  });

  return (
    <PageContainer component="main">
      <Typography component="h1" variant="h3">
        Categorías
      </Typography>
      <Typography component="p" color="text.secondary" sx={{ mb: 3 }}>
        Explora eventos y lugares por temática.
      </Typography>

      <CategoryFilters initialQuery={query} initialScope={scope} />

      <Typography component="p" variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {filtered.length} {filtered.length === 1 ? "categoría" : "categorías"}
      </Typography>
      <CategoryCards categories={filtered} />
    </PageContainer>
  );
}
