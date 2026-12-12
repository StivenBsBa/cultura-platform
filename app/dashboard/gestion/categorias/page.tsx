import { requireAdmin } from "@/lib/auth/guards";
import { categoryService } from "@/lib/services/category.service";
import { CategoryManager } from "@/components/admin/category-manager";
import { Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";

export default async function ManagedCategoriesPage() {
  await requireAdmin();
  const categories = await categoryService.list();

  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title="Categorías"
        description="Organiza las temáticas de eventos y lugares. Las categorías con referencias no pueden eliminarse."
      />
      <CategoryManager
        initial={categories.map((category) => ({
          ...category,
          createdAt: category.createdAt.toISOString(),
        }))}
      />
    </PageContainer>
  );
}
