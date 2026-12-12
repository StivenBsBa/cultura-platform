import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { userRepository } from "@/lib/repositories/user.repository";
import { UsersTable } from "@/components/admin/users-table";
import { Box, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";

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
      <Typography
        component="h1"
        variant="h3"
        sx={{
          fontFamily: "Georgia,serif",
          fontSize: "clamp(2rem,4vw,3rem)",
          fontWeight: 700,
          mb: 1,
        }}
      >
        Usuarios
      </Typography>
      <Typography component="p" color="text.secondary">
        Selecciona una cuenta para revisar sus datos o cambiar su rol. Edita tu propio perfil en{" "}
        <Link href="/dashboard">Mi cuenta</Link>.
      </Typography>
      <Box
        component="form"
        role="search"
        action="/dashboard/gestion/usuarios"
        sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1.5, my: 2 }}
      >
        <SearchInput
          key={query}
          name="q"
          defaultValue={query}
          maxLength={100}
          placeholder="Nombre o correo"
          aria-label="Buscar usuarios"
        />
        <Button type="submit">Buscar</Button>
        {query && <Link href="/dashboard/gestion/usuarios">Limpiar búsqueda</Link>}
      </Box>
      <Box
        component="nav"
        aria-label="Páginas de usuarios"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 2,
          flexWrap: "wrap",
          mb: 2,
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
