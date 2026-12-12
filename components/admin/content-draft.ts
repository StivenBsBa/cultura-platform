import { z } from "zod";
import { isMediaId, richTextForStorage } from "@/lib/content/rich-text-media";

const draftSchema = z.object({
  savedAt: z.number(),
  version: z.string().optional(),
  name: z.string(),
  slug: z.string(),
  summary: z.string(),
  content: z.object({
    type: z.literal("doc"),
    content: z.array(z.record(z.string(), z.unknown())).optional(),
  }),
  coverMediaId: z.string().refine(isMediaId).nullish(),
  categoryIds: z.array(z.string()),
  address: z.string(),
  cityId: z.string(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  placeId: z.string(),
  price: z.string(),
  capacity: z.string(),
  occurrences: z.array(
    z.object({
      id: z.string().optional(),
      startsAt: z.string(),
      endsAt: z.string(),
      timezone: z.string(),
    }),
  ),
});

export type ContentDraft = z.infer<typeof draftSchema>;

export function draftKey(actorId: string, kind: "event" | "place", id = "new") {
  return `cultura:draft:v1:${actorId}:${kind}:${id}`;
}

export function readDraft(key: string) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const draft = draftSchema.parse(JSON.parse(raw));
    return { ...draft, content: richTextForStorage(draft.content) };
  } catch {
    return null;
  }
}

export function writeDraft(
  key: string,
  draft: (Omit<ContentDraft, "content"> & { content: object }) | null,
) {
  try {
    if (draft)
      sessionStorage.setItem(
        key,
        JSON.stringify({ ...draft, content: richTextForStorage(draft.content) }),
      );
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
