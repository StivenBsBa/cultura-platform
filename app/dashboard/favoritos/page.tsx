import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { favoriteService } from "@/lib/services/favorite.service";
import { Stack, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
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
      <DashboardPageHeader
        title="Favoritos"
        description="Eventos y lugares que guardaste para encontrarlos rápidamente."
      />
      {groups.map((group) => (
        <Stack
          component="section"
          key={group.type}
          spacing={1.5}
          sx={{
            mt: 3,
            p: { xs: 2, md: 2.5 },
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
              direction="row"
              sx={{
                alignItems: "center",
                justifyContent: "space-between",
                gap: 2,
                minHeight: 64,
                px: 1.5,
                border: "1px solid #edf0ed",
                borderRadius: 1,
              }}
            >
              <Link
                href={"/" + group.path + "/" + item.slug}
                style={{ minWidth: 0, overflowWrap: "anywhere" }}
              >
                {item.name}
              </Link>
              <FavoriteButton type={group.type} targetId={item.id} saved />
            </Stack>
          ))}
        </Stack>
      ))}
    </PageContainer>
  );
}
