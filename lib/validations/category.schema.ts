import { slugify } from "@/lib/utils/slug";
import { z } from "zod";
export const categorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .transform((value) => value.normalize("NFC").replace(/\s+/g, " "))
      .pipe(
        z.string().min(2, "Escribe al menos 2 caracteres.").max(80, "Usa hasta 80 caracteres."),
      ),
    description: z.string().trim().max(500).default(""),
    scope: z.enum(["EVENT", "PLACE", "BOTH"]).default("BOTH"),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),
  })
  .strict()
  .refine((data) => data.slug || slugify(data.name).length >= 2, {
    path: ["name"],
    message: "Incluye al menos dos letras o números para generar el enlace.",
  });
