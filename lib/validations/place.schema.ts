import { ContentStatus } from "@/generated/prisma/client";
import { z } from "zod";
import {
  PLACE_ACCESSIBILITY_VALUES,
  PLACE_SERVICE_VALUES,
  WEEK_DAYS,
} from "@/lib/content/place-attributes";
import { cityDraftSchema, coordinatesSchema, paginationSchema, socialLinksSchema } from "./common";
const categoryIdsSchema = z
  .array(z.string().cuid())
  .max(8, "Elige hasta ocho categorías.")
  .refine((ids) => new Set(ids).size === ids.length, "No repitas categorías.");
const text = z
  .string()
  .trim()
  .transform((value) => value.normalize("NFC").replace(/\s+/g, " "));
const contentSchema = z.record(z.string(), z.unknown()).optional().nullable();
const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().max(max).nullable().optional(),
  );
const optionalPhone = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z
    .string()
    .trim()
    .regex(/^[+0-9()\s-]{7,30}$/, "Ingresa un número de teléfono válido.")
    .nullable()
    .optional(),
);
const optionalWebsite = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z
    .string()
    .trim()
    .max(255)
    .url("Ingresa una URL válida (ej. https://sitio.org).")
    .refine((value) => {
      try {
        return ["http:", "https:"].includes(new URL(value).protocol);
      } catch {
        return false;
      }
    }, "El sitio web debe iniciar con http:// o https://.")
    .nullable()
    .optional(),
);

const optionalEmail = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z
    .string()
    .trim()
    .max(160)
    .email("Ingresa un correo electrónico válido.")
    .transform((v) => v.toLowerCase())
    .nullable()
    .optional(),
);

const scheduleSchema = z.preprocess(
  (v) => (v && typeof v === "object" && Object.keys(v).length === 0 ? null : v),
  z
    .strictObject(
      Object.fromEntries(WEEK_DAYS.map(({ key }) => [key, optionalText(80)])) as Record<
        (typeof WEEK_DAYS)[number]["key"],
        ReturnType<typeof optionalText>
      >,
    )
    .nullable()
    .optional(),
);

const accessibilitySchema = z
  .array(z.enum(PLACE_ACCESSIBILITY_VALUES as [string, ...string[]]))
  .max(12)
  .refine((items) => new Set(items).size === items.length, "Atributos repetidos.");

const servicesSchema = z
  .array(z.enum(PLACE_SERVICE_VALUES as [string, ...string[]]))
  .max(12)
  .refine((items) => new Set(items).size === items.length, "Servicios repetidos.");

const galleryMediaIdsSchema = z
  .array(z.string().cuid())
  .max(12, "Puedes agregar hasta 12 fotografías a la galería.")
  .refine((ids) => new Set(ids).size === ids.length, "No repitas imágenes en la galería.");

const placeBaseSchema = z.strictObject({
  name: text.pipe(z.string().min(3, "Escribe al menos tres caracteres.").max(180)),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(180)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  summary: z.string().trim().min(10, "Escribe un resumen de al menos diez caracteres.").max(300),
  content: contentSchema,
  coverMediaId: z.string().cuid().nullable().optional(),
  address: text.pipe(
    z.string().min(5, "Escribe una dirección de al menos cinco caracteres.").max(300),
  ),
  openingHours: optionalText(200),
  phone: optionalPhone,
  email: optionalEmail,
  website: optionalWebsite,
  schedule: scheduleSchema,
  socialLinks: socialLinksSchema,
  accessibility: accessibilitySchema.optional(),
  services: servicesSchema.optional(),
  galleryMediaIds: galleryMediaIdsSchema.optional(),
  cityId: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().cuid().optional(),
  ),
  cityDraft: cityDraftSchema.nullable().optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  categoryIds: categoryIdsSchema.default([]),
  status: z.nativeEnum(ContentStatus).optional(),
});

export const placeCreateSchema = placeBaseSchema.superRefine((input, ctx) => {
  if (!input.cityId && !input.cityDraft) {
    ctx.addIssue({
      code: "custom",
      path: ["cityId"],
      message: "Selecciona una ciudad desde el catálogo o el mapa.",
    });
  }
});
export const placeUpdateSchema = placeBaseSchema
  .partial()
  .extend({
    status: z.nativeEnum(ContentStatus).optional(),
    categoryIds: categoryIdsSchema.optional(),
  })
  .refine(
    (input) =>
      (input.lat === undefined && input.lng === undefined) ||
      (input.lat !== undefined && input.lng !== undefined),
    "lat and lng must be provided together",
  );
export const placeQuerySchema = paginationSchema
  .extend({
    page: z.coerce
      .number()
      .int()
      .min(1)
      .max(Math.floor(2_147_483_647 / 100))
      .default(1),
    search: z.string().trim().max(120).optional(),
    category: z.string().max(100).optional(),
    city: z.string().max(80).optional(),
    cityId: z.string().cuid().optional(),
    accessibility: z.string().max(120).optional(),
    services: z.string().max(120).optional(),
    lat: z
      .union([z.number(), z.string().trim().min(1)])
      .pipe(z.coerce.number<string | number>().min(-90).max(90))
      .optional(),
    lng: z
      .union([z.number(), z.string().trim().min(1)])
      .pipe(z.coerce.number<string | number>().min(-180).max(180))
      .optional(),
    radius: z.coerce.number().positive().max(50_000).optional(),
    sort: z.enum(["distance", "newest", "name"]).default("newest"),
  })
  .refine(
    (input) =>
      (input.lat === undefined && input.lng === undefined) ||
      (input.lat !== undefined && input.lng !== undefined),
    "lat and lng must be provided together",
  )
  .refine(
    (q) =>
      (q.radius === undefined && q.sort !== "distance") ||
      (q.lat !== undefined && q.lng !== undefined && q.radius !== undefined),
    "Indica coordenadas y radio.",
  )
  .strict();
export type PlaceQuery = z.infer<typeof placeQuerySchema>;
export const nearbySchema = coordinatesSchema;
