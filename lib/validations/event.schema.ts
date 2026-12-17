import { ContentStatus, EventModality } from "@/generated/prisma/client";
import { z } from "zod";
import { paginationSchema } from "./common";

const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().max(max).nullable().optional(),
  );

const optionalHttpUrl = z.preprocess(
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
    }, "La URL debe iniciar con http:// o https://.")
    .nullable()
    .optional(),
);

const instant = z.union([
  z.date(),
  z
    .string()
    .transform((value) => value.replace(/(T\d{2}:\d{2})(Z|[+-]\d{2}:\d{2})$/, "$1:00$2"))
    .pipe(z.iso.datetime({ offset: true }))
    .transform((value) => new Date(value)),
]);
export const occurrenceSchema = z
  .strictObject({
    id: z.string().cuid().optional(),
    startsAt: instant,
    endsAt: instant,
    timezone: z
      .string()
      .trim()
      .min(3)
      .max(64)
      .refine((zone) => {
        try {
          new Intl.DateTimeFormat("es", { timeZone: zone });
          return true;
        } catch {
          return false;
        }
      }, "Zona horaria inválida."),
    isRescheduled: z.boolean().optional(),
    rescheduleNote: optionalText(200),
  })
  .refine(({ startsAt, endsAt }) => endsAt > startsAt, "endsAt must be after startsAt");
const categoryIdsSchema = z
  .array(z.string().cuid())
  .max(8)
  .refine((ids) => new Set(ids).size === ids.length, "Categorías repetidas.");
const contentSchema = z.record(z.string(), z.unknown()).optional().nullable();
const eventBaseSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .transform((v) => v.normalize("NFC").replace(/\s+/g, " "))
    .pipe(z.string().min(3).max(180)),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(180)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  summary: z.string().trim().min(10).max(300),
  content: contentSchema,
  coverMediaId: z.string().cuid().nullable().optional(),
  price: z.coerce.number().min(0).max(99_999_999),
  capacity: z.coerce.number().int().positive().max(2147483647).nullable().optional(),
  modality: z.nativeEnum(EventModality).optional(),
  registrationUrl: optionalHttpUrl,
  virtualUrl: optionalHttpUrl,
  virtualUrlPrivate: z.boolean().optional(),
  audience: optionalText(120),
  placeId: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().cuid().nullable().optional(),
  ),
  categoryIds: categoryIdsSchema.default([]),
  occurrences: z
    .array(occurrenceSchema)
    .min(1)
    .max(50)
    .refine((items) => {
      const ids = items.flatMap((i) => (i.id ? [i.id] : []));
      return (
        new Set(ids).size === ids.length &&
        new Set(items.map((i) => i.startsAt.getTime() + "/" + i.endsAt.getTime())).size ===
          items.length
      );
    }, "No repitas fechas ni identificadores."),
  status: z.nativeEnum(ContentStatus).optional(),
});
export const eventCreateSchema = eventBaseSchema.superRefine((data, ctx) => {
  const modality = data.modality ?? EventModality.IN_PERSON;
  if (modality !== EventModality.VIRTUAL && !data.placeId) {
    ctx.addIssue({
      code: "custom",
      path: ["placeId"],
      message:
        modality === EventModality.HYBRID
          ? "Un evento híbrido requiere seleccionar un lugar físico."
          : "Un evento presencial requiere seleccionar un lugar físico.",
    });
  }
});
export const eventUpdateSchema = eventBaseSchema.partial().extend({
  status: z.nativeEnum(ContentStatus).optional(),
  categoryIds: categoryIdsSchema.optional(),
});
export const eventQuerySchema = paginationSchema
  .extend({
    page: z.coerce
      .number()
      .int()
      .positive()
      .max(Math.floor(2147483647 / 100))
      .default(1),
    search: z.string().trim().max(120).optional(),
    category: z.string().max(100).optional(),
    cityId: z.string().cuid().optional(),
    city: z.string().max(80).optional(),
    startsFrom: z
      .union([z.iso.date().transform((v) => new Date(v + "T00:00:00-05:00")), instant])
      .optional(),
    startsTo: z
      .union([z.iso.date().transform((v) => new Date(v + "T23:59:59.999-05:00")), instant])
      .optional(),
    period: z.enum(["upcoming", "all", "past", "today", "weekend", "next_7_days"]).optional(),
    date: z.iso.date().optional(),
    modality: z.nativeEnum(EventModality).optional(),
    free: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    minPrice: z.coerce.number().min(0).max(99_999_999).optional(),
    maxPrice: z.coerce.number().min(0).max(99_999_999).optional(),
    sort: z.enum(["upcoming", "newest", "price_asc", "price_desc"]).default("upcoming"),
  })
  .refine(
    (input) => !input.startsFrom || !input.startsTo || input.startsFrom <= input.startsTo,
    "startsFrom must be before startsTo",
  )
  .refine(
    (q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice,
    "Rango de precios inválido.",
  )
  .strict();
export type EventQuery = z.infer<typeof eventQuerySchema>;
