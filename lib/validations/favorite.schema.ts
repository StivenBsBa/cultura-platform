import { z } from "zod";
export const favoriteSchema = z.strictObject({
  type: z.enum(["event", "place"]),
  targetId: z.string().cuid(),
});
