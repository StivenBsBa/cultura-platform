import { z } from "zod";
import { cityDraftSchema, paginationSchema, socialLinksSchema } from "./common";
import { Role } from "@/generated/prisma/client";
const mediaUrlSchema = z.union([
  z
    .string()
    .max(512)
    .url()
    .refine((value) => {
      try {
        return ["http:", "https:"].includes(new URL(value).protocol);
      } catch {
        return false;
      }
    }, "URL de imagen inválida."),
  z
    .string()
    .max(512)
    .regex(/^\/api\/v1\/uploads\/object\?key=/),
]);

const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().max(max).nullable().optional(),
  );

const optionalPhoneSchema = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z
    .string()
    .trim()
    .regex(/^[+0-9()\s-]{7,30}$/, "Ingresa un número de teléfono válido.")
    .nullable()
    .optional(),
);

const optionalWebsiteSchema = z.preprocess(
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

const optionalCityIdSchema = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().cuid().nullable().optional(),
);

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((value) => value.toLowerCase()),
    password: z.string().min(8).max(128),
    bio: optionalText(300),
    organization: optionalText(120),
    phone: optionalPhoneSchema,
    website: optionalWebsiteSchema,
    socialLinks: socialLinksSchema,
    cityId: optionalCityIdSchema,
    cityDraft: cityDraftSchema.nullable().optional(),
  })
  .strict();

export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    image: mediaUrlSchema.nullable().optional(),
    bio: optionalText(300),
    organization: optionalText(120),
    phone: optionalPhoneSchema,
    website: optionalWebsiteSchema,
    socialLinks: socialLinksSchema,
    cityId: optionalCityIdSchema,
    cityDraft: cityDraftSchema.nullable().optional(),
  })
  .strict()
  .refine(
    (value) =>
      [
        value.name,
        value.image,
        value.bio,
        value.organization,
        value.phone,
        value.website,
        value.socialLinks,
        value.cityId,
        value.cityDraft,
      ].some((field) => field !== undefined),
    {
      message: "Debes enviar al menos un campo para actualizar.",
    },
  );
export const adminUserUpdateSchema = z
  .object({
    userId: z.string().cuid(),
    name: z.string().trim().min(2).max(100).optional(),
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((value) => value.toLowerCase())
      .optional(),
    image: mediaUrlSchema.nullable().optional(),
    bio: optionalText(300),
    organization: optionalText(120),
    phone: optionalPhoneSchema,
    website: optionalWebsiteSchema,
    socialLinks: socialLinksSchema,
    cityId: optionalCityIdSchema,
    cityDraft: cityDraftSchema.nullable().optional(),
    confirmDemotion: z.literal(true).optional(),
    role: z.enum([Role.USER, Role.CREATOR]).optional(),
  })
  .strict()
  .refine(
    (data) =>
      [
        "name",
        "role",
        "email",
        "image",
        "bio",
        "organization",
        "phone",
        "website",
        "socialLinks",
        "cityId",
        "cityDraft",
      ].some((key) => key in data),
    "Indica al menos un cambio.",
  );

export const adminUsersQuerySchema = paginationSchema
  .extend({
    page: z.coerce.number().int().positive().max(21474836).default(1),
    search: z.string().trim().max(254).optional(),
    role: z.enum([Role.USER, Role.CREATOR]).optional(),
    sort: z.enum(["newest", "oldest", "name"]).default("newest"),
  })
  .strict();
export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;
export type AdminUserUpdate = z.infer<typeof adminUserUpdateSchema>;

export const adminPasswordResetSchema = z
  .object({ userId: z.string().cuid(), temporaryPassword: z.string().min(8).max(128) })
  .strict();

export const forcedPasswordChangeSchema = z
  .object({ password: z.string().min(8).max(128) })
  .strict();
