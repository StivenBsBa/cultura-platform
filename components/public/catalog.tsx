import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, MapPin, CalendarDays } from "lucide-react";
import { slugify } from "@/lib/utils/slug";
import styles from "./catalog.module.css";

type Listing = {
  name: string;
  slug: string;
  summary: string | null;
  coverMedia: { url: string; alt?: string | null } | null;
  categories: { category: { name: string } }[];
};
type EventListing = Listing & {
  price: { toString(): string };
  place: { name: string };
  occurrences: { startsAt: Date }[];
};
type PlaceListing = Listing & { city: { name: string }; address: string };

const illustrations = {
  naturaleza: "naturaleza",
  teatro: "teatro",
  gastronomia: "cocina",
  musica: "musica",
  arte: "arte",
};

function presentation(item: Listing) {
  const categories = item.categories.map(({ category }) => category.name);
  for (const [key, art] of Object.entries(illustrations)) {
    const label = categories.find((name) => slugify(name) === key);
    if (label) return { label, art };
  }
  return { label: categories[0], art: "valle" };
}

function CatalogCover({ item, detail = false }: { item: Listing; detail?: boolean }) {
  const { art, label } = presentation(item);
  return (
    <div className={styles.cover}>
      <Image
        src={item.coverMedia?.url || "/illustrations/" + art + ".svg"}
        alt={detail ? (item.coverMedia?.alt ?? "") : ""}
        width={600}
        height={300}
        unoptimized
        loading={detail ? "eager" : "lazy"}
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
  from,
}: {
  item: EventListing | PlaceListing;
  from?: Date;
  heading?: "h2" | "h3";
}) {
  const event = "occurrences" in item;
  const session = event ? item.occurrences.find((o) => !from || o.startsAt >= from) : undefined;
  const price = event ? Number(item.price) : null;
  return (
    <article className={styles.card}>
      <Link href={`/${event ? "eventos" : "lugares"}/${item.slug}`}>
        <CatalogCover item={item} />
        <div className={styles.body}>
          <div className={styles.meta}>
            {event ? (
              <>
                <CalendarDays size={17} aria-hidden />
                {session ? (
                  <time dateTime={session.startsAt.toISOString()}>
                    {new Intl.DateTimeFormat("es-CO", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: "America/Bogota",
                    }).format(session.startsAt)}
                  </time>
                ) : (
                  "Sin próximas fechas"
                )}
              </>
            ) : (
              <>
                <MapPin size={17} aria-hidden />
                {item.city.name}
              </>
            )}
          </div>
          <Heading>{item.name}</Heading>
          {item.summary && <p>{item.summary}</p>}
          <div className={styles.bottom}>
            <span>{event ? item.place.name : item.address}</span>
            {price !== null && (
              <strong>
                {price === 0
                  ? "Entrada libre"
                  : new Intl.NumberFormat("es-CO", {
                      style: "currency",
                      currency: "COP",
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 2,
                    }).format(price)}
              </strong>
            )}
            <ArrowUpRight size={20} aria-hidden />
          </div>
        </div>
      </Link>
    </article>
  );
}

export function CatalogDetailHeader({
  item,
  city,
  children,
}: {
  item: Listing;
  city: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.detail}>
      <CatalogCover item={item} detail />
      <div>
        <div className={styles.meta}>
          <MapPin aria-hidden size={18} />
          {city}
        </div>
        <h1>{item.name}</h1>
        {children}
      </div>
    </div>
  );
}
