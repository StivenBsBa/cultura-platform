import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Compass, Shapes } from "lucide-react";
import { PageContainer } from "@/components/ui/page-container";
import { EmptyState } from "@/components/ui/empty-state";
import { LocationAutocomplete } from "@/components/public/location-autocomplete";
import { CatalogCard, CatalogGrid } from "@/components/public/catalog";
import { CategoryCards } from "@/components/public/category-cards";
import { currentActor } from "@/lib/auth/session";
import { categoryService } from "@/lib/services/category.service";
import { eventService } from "@/lib/services/event.service";
import { favoriteService } from "@/lib/services/favorite.service";
import { placeService } from "@/lib/services/place.service";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Cultura Platform — Eventos, lugares y experiencias culturales" },
  description:
    "Descubre eventos próximos, museos, centros culturales, espacios naturales y categorías culturales cerca de ti.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Cultura Platform — Eventos, lugares y experiencias culturales",
    description:
      "Descubre eventos próximos, museos, centros culturales, espacios naturales y categorías culturales cerca de ti.",
  },
};

export default async function HomePage() {
  const from = new Date();
  const [events, places, allCategories, actor] = await Promise.all([
    eventService.list({ page: 1, pageSize: 3, sort: "upcoming" }),
    placeService.list({ page: 1, pageSize: 3, sort: "newest" }),
    categoryService.list(),
    currentActor(),
  ]);
  const favorites = actor ? await favoriteService.listIds(actor.id) : null;
  const featuredCategories = [...allCategories]
    .filter((category) => category._count.events + category._count.places > 0)
    .sort(
      (a, b) =>
        b._count.events + b._count.places - (a._count.events + a._count.places) ||
        a.name.localeCompare(b.name, "es"),
    )
    .slice(0, 6);

  return (
    <main>
      <PageContainer>
        <section className={styles.hero}>
          <div className={styles.intro}>
            <p className={styles.kicker}>Cultura, turismo y comunidad</p>
            <h1>
              Encuentra historias para vivir <em>cerca de ti.</em>
            </h1>
            <p>
              Explora eventos, museos, espacios naturales y experiencias culturales de tu ciudad.
            </p>
            <LocationAutocomplete />
            <Link className={styles.link} href="/categorias">
              <Shapes size={18} aria-hidden="true" />
              Explorar categorías <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <Image
            className={styles.landscape}
            src="/illustrations/valle.svg"
            width={720}
            height={470}
            alt=""
            preload
            unoptimized
          />
        </section>
      </PageContainer>
      <div className={styles.agenda}>
        <PageContainer>
          <section aria-labelledby="agenda">
            <div className={styles.title}>
              <h2 id="agenda">
                <CalendarDays aria-hidden="true" />
                Próximos eventos
              </h2>
              <Link className={styles.link} href="/eventos">
                Ver agenda <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
            {events.data.length > 0 ? (
              <CatalogGrid>
                {events.data.map((event) => (
                  <CatalogCard
                    key={event.id}
                    item={event}
                    from={from}
                    heading="h3"
                    showFavorite={Boolean(actor)}
                    favoriteSaved={favorites?.eventIds.has(event.id)}
                  />
                ))}
              </CatalogGrid>
            ) : (
              <EmptyState>
                Aún no hay eventos programados. Mientras tanto, descubre los lugares de la ciudad.
              </EmptyState>
            )}
          </section>

          <section aria-labelledby="places">
            <div className={styles.title}>
              <h2 id="places">
                <Compass aria-hidden="true" />
                Lugares para descubrir
              </h2>
              <Link className={styles.link} href="/lugares">
                Ver lugares <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
            {places.data.length > 0 ? (
              <CatalogGrid>
                {places.data.map((place) => (
                  <CatalogCard
                    key={place.id}
                    item={place}
                    heading="h3"
                    showFavorite={Boolean(actor)}
                    favoriteSaved={favorites?.placeIds.has(place.id)}
                  />
                ))}
              </CatalogGrid>
            ) : (
              <EmptyState>Aún no hay lugares culturales publicados.</EmptyState>
            )}
          </section>

          {featuredCategories.length > 0 && (
            <section aria-labelledby="categories">
              <div className={styles.title}>
                <h2 id="categories">
                  <Shapes aria-hidden="true" />
                  Temáticas destacadas
                </h2>
                <Link className={styles.link} href="/categorias">
                  Ver todas las categorías <ArrowRight size={18} aria-hidden="true" />
                </Link>
              </div>
              <CategoryCards categories={featuredCategories} heading="h3" />
            </section>
          )}
        </PageContainer>
      </div>
    </main>
  );
}
