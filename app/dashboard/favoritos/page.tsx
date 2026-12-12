import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { favoriteService } from "@/lib/services/favorite.service";
import { Stack, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { FavoriteButton } from "@/components/favorite-button";

export default async function DashboardFavoritesPage() {
  const actor = await requireUser("/dashboard/favoritos");
  const [events, places] = await favoriteService.list(actor.id);
  const groups = [
    { title: "Eventos", path: "eventos", type: "event", items: events.map((row) => row.event) },
    { title: "Lugares", path: "lugares", type: "place", items: places.map((row) => row.place) },
  ] as const;
  return (
    <PageContainer component="main">
      <Link
        href="/dashboard"
        style={{
          color: "#205948",
          fontWeight: 700,
          display: "inline-flex",
          alignItems: "center",
          minHeight: 44,
        }}
      >
        ← Volver a mi cuenta
      </Link>
      <Typography
        component="h1"
        variant="h3"
        sx={{ fontFamily: "Georgia,serif", fontSize: "clamp(2rem,4vw,3rem)", fontWeight: 700 }}
      >
        Favoritos
      </Typography>
      {groups.map((group) => (
        <Stack
          component="section"
          key={group.type}
          spacing={2}
          sx={{
            mt: 3,
            p: { xs: 2, md: 3 },
            bgcolor: "background.paper",
            border: "1px solid #d9e1dc",
            borderRadius: 1.5,
            "& a": {
              color: "secondary.dark",
              fontWeight: 700,
              textDecoration: "underline",
              textUnderlineOffset: "4px",
            },
          }}
        >
          <Typography component="h2" variant="h5">
            {group.title} ({group.items.length})
          </Typography>
          {!group.items.length && (
            <Typography>
              Aún no has guardado {group.path}.{" "}
              <Link href={"/" + group.path}>Explorar {group.path}</Link>
            </Typography>
          )}
          {group.items.map((item) => (
            <Stack
              key={item.id}
              direction={{ xs: "column", sm: "row" }}
              sx={{
                alignItems: { xs: "start", sm: "center" },
                justifyContent: "space-between",
                overflowWrap: "anywhere",
              }}
            >
              <Link href={"/" + group.path + "/" + item.slug}>{item.name}</Link>
              <FavoriteButton type={group.type} targetId={item.id} saved />
            </Stack>
          ))}
        </Stack>
      ))}
    </PageContainer>
  );
}
