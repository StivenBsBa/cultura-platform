import Link from "next/link";
import { CalendarPlus, MapPinPlus, Compass, MapPin } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { canCreateContent, canManageUsers, canModerate } from "@/lib/permissions";
import { eventRepository } from "@/lib/repositories/event.repository";
import { placeRepository } from "@/lib/repositories/place.repository";
import { userRepository } from "@/lib/repositories/user.repository";
import { categoryRepository } from "@/lib/repositories/category.repository";
import { mediaRepository } from "@/lib/repositories/media.repository";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { PageContainer } from "@/components/ui/page-container";
import { MyProfileCard } from "@/components/profile/my-profile-card";
import { redirect } from "next/navigation";
import styles from "./dashboard.module.css";

export default async function DashboardPage() {
  const actor = await requireUser();
  const manage = canManageUsers(actor);
  const create = canCreateContent(actor);
  const moderate = canModerate(actor);
  const pending = {
    status: "PENDING_REVIEW" as const,
    ...(manage ? {} : { author: { role: "CREATOR" as const } }),
  };
  const [user, stats, events, places, pendingEvents, pendingPlaces, users, categories, media] =
    await Promise.all([
      userRepository.findPublicById(actor.id),
      userRepository.profileStats(actor.id, create),
      manage ? eventRepository.count({}) : 0,
      manage ? placeRepository.count({}) : 0,
      moderate ? eventRepository.count(pending) : 0,
      moderate ? placeRepository.count(pending) : 0,
      manage ? userRepository.count(undefined, actor.id) : 0,
      manage ? categoryRepository.count() : 0,
      manage ? mediaRepository.count() : 0,
    ]);
  if (!user) redirect("/login");
  return (
    <PageContainer component="main">
      <MyProfileCard
        initial={{
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          createdAt: user.createdAt.toISOString(),
        }}
        favorites={stats.favorites}
      />
      <section>
        <div className={styles.sectionHeader}>
          <h2>{create ? "Gestión de contenido" : "Explorar"}</h2>
          <div className={styles.actions}>
            {create ? (
              <>
                <Link href="/dashboard/gestion/eventos/nuevo">
                  <CalendarPlus size={19} aria-hidden />
                  Crear evento
                </Link>
                <Link href="/dashboard/gestion/lugares/nuevo">
                  <MapPinPlus size={19} aria-hidden />
                  Crear lugar
                </Link>
              </>
            ) : (
              <>
                {" "}
                <Link href="/eventos">
                  <Compass size={19} aria-hidden />
                  Explorar eventos
                </Link>
                <Link href="/lugares">
                  <MapPin size={19} aria-hidden />
                  Explorar lugares
                </Link>
              </>
            )}
          </div>
        </div>
        {create && (
          <SummaryCards
            cards={[
              {
                label: manage ? "Eventos" : "Mis eventos",
                value: manage ? events : stats.events,
                href: "/dashboard/gestion/eventos",
              },
              {
                label: manage ? "Lugares" : "Mis lugares",
                value: manage ? places : stats.places,
                href: "/dashboard/gestion/lugares",
              },
              ...(moderate
                ? [
                    {
                      label: "Pendientes de revisión",
                      value: pendingEvents + pendingPlaces,
                      href: "/dashboard/gestion/moderacion",
                    },
                  ]
                : []),
            ]}
          />
        )}
      </section>
      {manage && (
        <section>
          <h2>Administración</h2>
          <SummaryCards
            cards={[
              { label: "Usuarios", value: users, href: "/dashboard/gestion/usuarios" },
              { label: "Categorías", value: categories, href: "/dashboard/gestion/categorias" },
              { label: "Biblioteca de imágenes", value: media, href: "/dashboard/gestion/media" },
            ]}
          />
        </section>
      )}
      {create && (
        <section className={styles.activity}>
          <h2>Mi actividad</h2>
          <ul>
            {manage && (
              <>
                <li>
                  Eventos creados <strong>{stats.events}</strong>
                </li>
                <li>
                  Lugares creados <strong>{stats.places}</strong>
                </li>
              </>
            )}
            <li>
              Publicaciones visibles <strong>{stats.published}</strong>
            </li>
            <li>
              Enviadas a revisión <strong>{stats.pending}</strong>
            </li>
          </ul>
        </section>
      )}
    </PageContainer>
  );
}
