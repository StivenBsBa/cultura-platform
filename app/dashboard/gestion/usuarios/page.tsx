import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Gestión de usuarios" };
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { listAccounts } from "@/lib/repositories/admin-users.repository";
import { adminUsersQuerySchema } from "@/lib/validations/user.schema";
import { UsersTable } from "@/components/admin/users-table";
import { UserSearch } from "@/components/admin/user-search";
import { PageContainer } from "@/components/ui/page-container";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import { normalizePlaceSocialLinks } from "@/lib/content/place-attributes";
import { Box, Typography } from "@mui/material";

export default async function ManagedUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireAdmin();
  const params = await searchParams;
  const fields = adminUsersQuerySchema.shape;
  const query = {
    search: fields.search.catch("").parse(params.q) ?? "",
    role: fields.role.catch(undefined).parse(params.role),
    sort: fields.sort.catch("newest").parse(params.sort),
    page: fields.page.catch(1).parse(params.page),
    pageSize: 24,
  };
  const [{ users, total, pages, page }, cities] = await Promise.all([
    listAccounts(actor.id, query),
    prisma.city.findMany({
      select: { id: true, name: true, region: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
  ]);
  const filters = { q: query.search, role: query.role ?? "", sort: query.sort };
  const href = (page: number) => ({
    pathname: "/dashboard/gestion/usuarios",
    query: { ...filters, page },
  });
  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title="Usuarios"
        description={
          <>
            Gestiona las demás cuentas. Para editar la tuya, abre{" "}
            <Link href="/dashboard/perfil">Mi perfil</Link>.
          </>
        }
      />
      <UserSearch {...filters} />
      <Box
        component="nav"
        aria-label="Páginas de usuarios"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          flexWrap: "wrap",
          mb: 1.5,
          "& a": { fontWeight: 700, textDecoration: "underline", py: 1 },
        }}
      >
        <Typography component="span" sx={{ fontWeight: 700, mr: "auto" }} aria-live="polite">
          Resultados ({total})
        </Typography>
        {pages > 1 && (
          <>
            {page > 1 && <Link href={href(page - 1)}>Anterior</Link>}
            <span>
              Página {page} de {pages}
            </span>
            {page < pages && <Link href={href(page + 1)}>Siguiente</Link>}
          </>
        )}
      </Box>
      <UsersTable
        key={JSON.stringify([filters, page])}
        cities={cities.map((c) => ({
          id: c.id,
          label: c.region ? `${c.name}, ${c.region.name}` : c.name,
        }))}
        initial={users.map((user) => ({
          ...user,
          socialLinks: normalizePlaceSocialLinks(user.socialLinks),
          lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        }))}
      />
    </PageContainer>
  );
}
