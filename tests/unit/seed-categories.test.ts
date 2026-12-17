import { describe, expect, it } from "vitest";
import { categorySchema } from "@/lib/validations/category.schema";
import { slugify } from "@/lib/utils/slug";
import { DEMO_EVENTS, DEMO_PLACES, SEED_CATEGORIES } from "@/prisma/seed-data";

describe("catálogo de categorías y datos demo del seed", () => {
  it("valida todas las categorías contra categorySchema con slugs canónicos y descripciones completas", () => {
    const names = new Set<string>();
    const slugs = new Set<string>();

    for (const category of SEED_CATEGORIES) {
      const parsed = categorySchema.safeParse(category);
      expect(parsed.success, `Categoría inválida: ${category.name}`).toBe(true);
      expect(category.slug).toBe(slugify(category.name));
      expect(category.description.length).toBeGreaterThanOrEqual(60);
      expect(category.description.length).toBeLessThanOrEqual(500);
      expect(names.has(category.name)).toBe(false);
      expect(slugs.has(category.slug)).toBe(false);
      names.add(category.name);
      slugs.add(category.slug);
    }
  });

  it("cubre los tres tipos de uso (EVENT, PLACE y BOTH)", () => {
    const scopes = new Set(SEED_CATEGORIES.map((category) => category.scope));
    expect(scopes).toEqual(new Set(["EVENT", "PLACE", "BOTH"]));
  });

  it("asocia lugares y eventos demo respetando el scope y cubriendo el 100% de categorías", () => {
    const bySlug = new Map(SEED_CATEGORIES.map((category) => [category.slug, category]));
    const placeSlugs = new Set(DEMO_PLACES.map((place) => place.slug));
    const covered = new Set<string>();

    for (const place of DEMO_PLACES) {
      expect(place.categorySlugs.length).toBeGreaterThan(0);
      for (const slug of place.categorySlugs) {
        const category = bySlug.get(slug);
        expect(category, `Categoría desconocida en lugar ${place.slug}: ${slug}`).toBeDefined();
        expect(["PLACE", "BOTH"]).toContain(category!.scope);
        covered.add(slug);
      }
    }

    for (const event of DEMO_EVENTS) {
      expect(placeSlugs.has(event.placeSlug)).toBe(true);
      expect(event.categorySlugs.length).toBeGreaterThan(0);
      expect(event.occurrences.length).toBeGreaterThan(0);
      for (const slug of event.categorySlugs) {
        const category = bySlug.get(slug);
        expect(category, `Categoría desconocida en evento ${event.slug}: ${slug}`).toBeDefined();
        expect(["EVENT", "BOTH"]).toContain(category!.scope);
        covered.add(slug);
      }
      for (const occ of event.occurrences) {
        expect(new Date(occ.endsAt).getTime()).toBeGreaterThan(new Date(occ.startsAt).getTime());
      }
    }

    const uncovered = SEED_CATEGORIES.filter((c) => !covered.has(c.slug)).map((c) => c.slug);
    expect(uncovered).toEqual([]);
  });
});
