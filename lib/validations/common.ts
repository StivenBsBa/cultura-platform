import { z } from "zod";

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
