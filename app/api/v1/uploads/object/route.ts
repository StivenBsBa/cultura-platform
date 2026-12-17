import sharp from "sharp";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getObject } from "@/lib/storage/s3";
import { mediaRepository } from "@/lib/repositories/media.repository";
import { currentActor } from "@/lib/auth/session";

const keySchema = z.string().regex(/^[a-z]+\/[a-z0-9]+\/[a-z0-9_-]+\/[a-f0-9-]+\.(jpg|png|webp)$/i);

export async function GET(request: NextRequest) {
  const mediaId = z.string().cuid().safeParse(request.nextUrl.searchParams.get("id"));
  const legacyKey = keySchema.safeParse(request.nextUrl.searchParams.get("key"));
  const media = mediaId.success
    ? await mediaRepository.findById(mediaId.data)
    : legacyKey.success
      ? ((await mediaRepository.findByObjectKey(legacyKey.data)) ??
        (await mediaRepository.findByLegacyKey(legacyKey.data)))
      : null;
  const key =
    media?.objectKey ??
    (media?.url.startsWith("/api/v1/uploads/object?key=")
      ? keySchema.safeParse(new URL(media.url, request.url).searchParams.get("key")).data
      : null);
  const noStoreHeaders = {
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
    "X-Content-Type-Options": "nosniff",
  };
  if (!media || !key || media.deletionState === "DELETING")
    return new Response("Not found", { status: 404, headers: noStoreHeaders });
  const actor = await currentActor();
  const privileged = actor?.id === media.ownerId || actor?.role === "ADMIN";
  const isPreview = request.nextUrl.searchParams.get("preview") === "1";
  if (!privileged) {
    if (isPreview) return new Response("Not found", { status: 404, headers: noStoreHeaders });
    const allowed = await mediaRepository.isPubliclyReferenced(media.id);
    if (!allowed) return new Response("Not found", { status: 404, headers: noStoreHeaders });
  }
  const etag = `W/"${media.id}-${media.ownerId}-${media.size ?? 0}-orig"`;
  const headers = privileged
    ? noStoreHeaders
    : {
        ...noStoreHeaders,
        "Cache-Control": "private, no-cache",
        ETag: etag,
      };
  const ifNoneMatch = request.headers.get("if-none-match");
  if (
    !privileged &&
    ifNoneMatch &&
    ifNoneMatch
      .split(",")
      .map((tag) => tag.trim())
      .includes(etag)
  ) {
    return new Response(null, { status: 304, headers });
  }
  try {
    const result = await getObject(key);
    if (!result.Body) return new Response("Not found", { status: 404, headers: noStoreHeaders });
    if (isPreview) {
      const bytes = await result.Body.transformToByteArray();
      const preview = await sharp(bytes, { limitInputPixels: 40000000 })
        .rotate()
        .resize(480, 320, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 78 })
        .toBuffer();
      return new Response(new Uint8Array(preview), {
        headers: { ...headers, "Content-Type": "image/webp" },
      });
    }
    return new Response(await result.Body.transformToWebStream(), {
      headers: {
        "Content-Type": result.ContentType ?? "application/octet-stream",
        ...headers,
      },
    });
  } catch {
    return new Response("Not found", { status: 404, headers: noStoreHeaders });
  }
}
