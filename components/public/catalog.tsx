import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, MapPin, CalendarDays } from "lucide-react";
import {
  formatBogotaShortDateTime,
  formatPriceCOP,
  resolveCategoryPresentation,
} from "@/lib/utils/format";
import { FavoriteButton } from "@/components/favorite-button";
import styles from "./catalog.module.css";

type Listing = {
  id?: string;
  name: string;
  slug: string;
  summary: string | null;
  coverMedia: { url: string; alt?: string | null } | null;
  categories: { category: { name: string } }[];
};
type EventListing = Listing & {
  price: { toString(): string };
  place?: { name: string } | null;
  modality?: "IN_PERSON" | "VIRTUAL" | "HYBRID" | null;
  sessionId?: string;
  occurrences: { id?: string; startsAt: Date; endsAt?: Date }[];
};
type PlaceListing = Listing & {
  city: { name: string };
  address: string;
  distanceMeters?: number;
};

function formatDistance(meters: number) {
  if (meters < 1000) return `A ${Math.round(meters)} m`;
  return `A ${new Intl.NumberFormat("es-CO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(meters / 1000)} km`;
}

function CatalogCover({ item, detail = false }: { item: Listing; detail?: boolean }) {
  const { illustrationUrl, label } = resolveCategoryPresentation(item.categories);
  return (
    <div className={styles.cover}>
      <Image
        src={item.coverMedia?.url || illustrationUrl}
        alt={detail ? (item.coverMedia?.alt ?? "") : ""}
        width={600}
        height={300}
        unoptimized
        loading={detail ? "eager" : "lazy"}
        fetchPriority={detail ? "high" : undefined}
      />
      {label && <span>{label}</span>}
    </div>
  );
}

export function CatalogGrid({ children }: { children: React.ReactNode }) {
  return <div className={styles.grid}>{children}</div>;
}

export function CatalogCard({
  item,
  heading: Heading = "h2",
  query,
  from,
  favoriteSaved,
  showFavorite = false,
}: {
  item: EventListing | PlaceListing;
  query?: string;
  from?: Date;
  heading?: "h2" | "h3";
  favoriteSaved?: boolean;
  showFavorite?: boolean;
}) {
  const event = "occurrences" in item;
  const session = event
    ? item.occurrences.find((o) =>
        item.sessionId ? o.id === item.sessionId : !from || (o.endsAt ?? o.startsAt) > from,
      )
    : undefined;
  const price = event ? Number(item.price) : null;
  const sessionState =
    event && session && from
      ? session.endsAt && session.endsAt <= from
        ? "Finalizado"
        : session.startsAt <= from && (!session.endsAt || session.endsAt > from)
          ? "En curso"
          : null
      : null;

  return (
    <article className={styles.card}>
      <Link href={`/${event ? "eventos" : "lugares"}/${item.slug}` + (query ? "?" + query : "")}>
        <CatalogCover item={item} />
        <div className={styles.body}>
          <div className={styles.meta}>
            {event ? (
              <>
                <CalendarDays size={17} aria-hidden="true" />
                {session ? (
                  <time dateTime={session.startsAt.toISOString()}>
                    {formatBogotaShortDateTime(session.startsAt)}
                  </time>
                ) : (
                  "Sin próximas fechas"
                )}
                {sessionState && (
                  <span
                    className={
                      sessionState === "En curso" ? styles.stateLive : styles.stateFinished
                    }
                  >
                    {sessionState}
                  </span>
                )}
              </>
            ) : (
              <>
                <MapPin size={17} aria-hidden="true" />
                <span>{item.city.name}</span>
                {item.distanceMeters !== undefined && (
                  <span className={styles.distance}>{formatDistance(item.distanceMeters)}</span>
                )}
              </>
            )}
          </div>
          <Heading>{item.name}</Heading>
          {item.summary && <p>{item.summary}</p>}
          <div className={styles.bottom}>
            <span>{event ? (item.place?.name ?? "Ubicación no disponible") : item.address}</span>
            {price !== null && <strong>{formatPriceCOP(price)}</strong>}
            <ArrowUpRight size={20} aria-hidden="true" />
          </div>
        </div>
      </Link>
      {showFavorite && item.id && (
        <div className={styles.favoriteAction}>
          <FavoriteButton
            type={event ? "event" : "place"}
            targetId={item.id}
            saved={Boolean(favoriteSaved)}
            compact
            labelContext={item.name}
          />
        </div>
      )}
    </article>
  );
}

export function CatalogDetailHeader({
  item,
  city,
  heading: Heading = "h1",
  children,
}: {
  item: Listing;
  city: string;
  heading?: "h1" | "h2";
  children: React.ReactNode;
}) {
  return (
    <div className={styles.detail}>
      <CatalogCover item={item} detail />
      <div>
        <div className={styles.meta}>
          <MapPin aria-hidden="true" size={18} />
          {city}
        </div>
        <Heading>{item.name}</Heading>
        {children}
      </div>
    </div>
  );
}
