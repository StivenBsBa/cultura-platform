import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { categoryService } from "@/lib/services/category.service";
import { CategoryManager } from "@/components/admin/category-manager";
import { PageContainer } from "@/components/ui/page-container";

export const metadata: Metadata = { title: "Gestión de categorías" };

export default async function ManagedCategoriesPage() {
  await requireAdmin();
  const categories = await categoryService.listAdmin();

  return (
    <PageContainer component="main">
      <CategoryManager
        initial={categories.map((category) => ({
          ...category,
          createdAt: category.createdAt.toISOString(),
        }))}
      />
    </PageContainer>
  );
}
