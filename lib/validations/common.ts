import { z } from "zod";
import { SOCIAL_NETWORKS, type SocialNetworkKey } from "@/lib/content/place-attributes";

export const paginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).max(21474836).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();
export const coordinatesSchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
    radius: z.coerce.number().positive().max(50_000).default(5_000),
  })
  .strict();

export const cityDraftSchema = z
  .object({
    name: z
      .string()
      .trim()
      .transform((v) => v.normalize("NFC").replace(/\s+/g, " "))
      .pipe(z.string().min(2).max(100)),
    region: z
      .string()
      .trim()
      .transform((v) => v.normalize("NFC").replace(/\s+/g, " "))
      .pipe(z.string().min(2).max(100)),
    country: z
      .string()
      .trim()
      .transform((v) => v.normalize("NFC").replace(/\s+/g, " "))
      .pipe(z.string().min(2).max(100))
      .default("Colombia"),
    countryCode: z
      .string()
      .trim()
      .length(2)
      .transform((v) => v.toUpperCase())
      .default("CO"),
  })
  .strict();

export type CityDraft = z.infer<typeof cityDraftSchema>;

const optionalSocialUrl = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z
    .string()
    .trim()
    .max(255)
    .url("Ingresa una URL válida (ej. https://instagram.com/...).")
    .refine((value) => {
      try {
        return ["http:", "https:"].includes(new URL(value).protocol);
      } catch {
        return false;
      }
    }, "El enlace debe iniciar con http:// o https://.")
    .optional(),
);

export const socialLinksSchema = z.preprocess(
  (v) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return v ?? null;
    const cleaned = Object.fromEntries(
      Object.entries(v as Record<string, unknown>).filter(
        ([, val]) => typeof val === "string" && val.trim() !== "",
      ),
    );
    return Object.keys(cleaned).length === 0 ? null : cleaned;
  },
  z
    .strictObject(
      Object.fromEntries(SOCIAL_NETWORKS.map(({ key }) => [key, optionalSocialUrl])) as Record<
        SocialNetworkKey,
        typeof optionalSocialUrl
      >,
    )
    .nullable()
    .optional(),
);
