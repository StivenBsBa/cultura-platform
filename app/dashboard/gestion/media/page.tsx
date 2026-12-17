import type { Metadata } from "next";
import { requireContentManager } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Biblioteca de imágenes" };
import { libraryQuery, listLibrary, pageSize } from "@/lib/repositories/media-library";
import { MediaGrid } from "@/components/admin/media-grid";
import { PageContainer } from "@/components/ui/page-container";

export default async function ManagedMediaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireContentManager();
  const query = libraryQuery.parse(await searchParams);
  if (actor.role !== "ADMIN") query.owner = "";
  const result = await listLibrary(actor, query);
  return (
    <PageContainer component="main">
      <MediaGrid admin={actor.role === "ADMIN"} query={query} {...result} pageSize={pageSize} />
    </PageContainer>
  );
}
