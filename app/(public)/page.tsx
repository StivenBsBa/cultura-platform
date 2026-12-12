import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Compass, Shapes } from "lucide-react";
import { PageContainer } from "@/components/ui/page-container";
import { LocationAutocomplete } from "@/components/public/location-autocomplete";
import { CatalogCard, CatalogGrid } from "@/components/public/catalog";
import { eventService } from "@/lib/services/event.service";
import { placeService } from "@/lib/services/place.service";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const from = new Date();
  const [events, places] = await Promise.all([
    eventService.list({ page: 1, pageSize: 3, sort: "upcoming" }),
    placeService.list({ page: 1, pageSize: 3, sort: "newest" }),
  ]);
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
              <Shapes size={18} aria-hidden />
              Explorar categorías <ArrowRight size={17} aria-hidden />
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
                <CalendarDays aria-hidden />
                Próximos eventos
              </h2>
              <Link className={styles.link} href="/eventos">
                Ver agenda <ArrowRight size={18} aria-hidden />
              </Link>
            </div>
            <CatalogGrid>
              {events.data.map((event) => (
                <CatalogCard key={event.id} item={event} from={from} heading="h3" />
              ))}
            </CatalogGrid>
            {!events.data.length && (
              <p>
                Aún no hay eventos programados. Mientras tanto, descubre los lugares de la ciudad.
              </p>
            )}
          </section>
          {places.data.length > 0 && (
            <section aria-labelledby="places">
              <div className={styles.title}>
                <h2 id="places">
                  <Compass aria-hidden />
                  Lugares para descubrir
                </h2>
                <Link className={styles.link} href="/lugares">
                  Ver lugares <ArrowRight size={18} aria-hidden />
                </Link>
              </div>
              <CatalogGrid>
                {places.data.map((place) => (
                  <CatalogCard key={place.id} item={place} heading="h3" />
                ))}
              </CatalogGrid>
            </section>
          )}
        </PageContainer>
      </div>
    </main>
  );
}
