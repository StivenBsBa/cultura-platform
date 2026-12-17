import { slugify } from "@/lib/utils/slug";

const priceFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const dateTimeMediumFormatter = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Bogota",
});

const dateTimeShortFormatter = new Intl.DateTimeFormat("es-CO", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Bogota",
});

const illustrations: Record<string, string> = {
  naturaleza: "naturaleza",
  teatro: "teatro",
  gastronomia: "cocina",
  musica: "musica",
  arte: "arte",
};

export function formatPriceCOP(value: number | { toString(): string }) {
  const numeric = typeof value === "number" ? value : Number(value);
  return numeric === 0 ? "Entrada libre" : priceFormatter.format(numeric);
}

export function formatBogotaDateTime(date: Date) {
  return dateTimeMediumFormatter.format(date);
}

export function formatBogotaShortDateTime(date: Date) {
  return dateTimeShortFormatter.format(date);
}

export function resolveCategoryPresentation(categories: { category: { name: string } }[]) {
  const names = categories.map(({ category }) => category.name);
  for (const [key, art] of Object.entries(illustrations)) {
    const label = names.find((name) => slugify(name) === key);
    if (label) return { label, art, illustrationUrl: `/illustrations/${art}.svg` };
  }
  return { label: names[0], art: "valle", illustrationUrl: "/illustrations/valle.svg" };
}
