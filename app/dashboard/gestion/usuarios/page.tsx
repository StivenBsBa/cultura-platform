import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { userRepository } from "@/lib/repositories/user.repository";
import { UsersTable } from "@/components/admin/users-table";
import { Box, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { UserSearch } from "@/components/admin/user-search";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";

const pageSize = 24;
export default async function ManagedUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
}) {
  const actor = await requireAdmin();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const total = await userRepository.count(query, actor.id);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(params.page)) || 1));
  const users = await userRepository.findMany((page - 1) * pageSize, pageSize, query, actor.id);
  const href = (index: number) => ({
    pathname: "/dashboard/gestion/usuarios",
    query: { q: query, page: index },
  });

  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title="Usuarios"
        description={
          <>
            Revisa cuentas y cambia roles cuando corresponda. Para editar tu cuenta, abre{" "}
            <Link href="/dashboard/perfil">Mi perfil</Link>.
          </>
        }
      />
      <UserSearch initialQuery={query} />
      <Box
        component="nav"
        aria-label="Páginas de usuarios"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 2,
          flexWrap: "wrap",
          mb: 2,
          p: 1.5,
          border: "1px solid #dde4df",
          borderRadius: 1,
          bgcolor: "background.paper",
          "& a": { fontWeight: 700, textDecoration: "underline", py: 1.5 },
        }}
      >
        <span>Resultados ({total})</span>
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
        key={JSON.stringify([query, page, users.map((user) => user.id)])}
        initial={users.map((user) => ({ ...user, createdAt: user.createdAt.toISOString() }))}
      />
    </PageContainer>
  );
}
