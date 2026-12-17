import {
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  CopyObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NodeHttpHandler } from "@smithy/node-http-handler";

function positiveMilliseconds(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}
const operationTimeoutMs = positiveMilliseconds(process.env.S3_OPERATION_TIMEOUT_MS, 8000);
const connectionTimeoutMs = positiveMilliseconds(process.env.S3_CONNECTION_TIMEOUT_MS, 1500);
const responseTimeoutMs = positiveMilliseconds(process.env.S3_RESPONSE_TIMEOUT_MS, 5000);
const maxAttempts = Math.min(3, positiveMilliseconds(process.env.S3_MAX_ATTEMPTS, 1));
const requestHandler = new NodeHttpHandler({
  connectionTimeout: Math.min(connectionTimeoutMs, operationTimeoutMs),
  requestTimeout: Math.min(responseTimeoutMs, operationTimeoutMs),
  throwOnRequestTimeout: true,
});
export class StorageUnavailableError extends Error {
  constructor(readonly phase: "read" | "delete" | "restore") {
    super("Storage unavailable");
  }
}

const s3 = new S3Client({
  requestHandler,
  maxAttempts,
  region: process.env.S3_REGION ?? "us-east-1",
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_RUNTIME_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.S3_RUNTIME_SECRET_ACCESS_KEY ?? "",
  },
});
// El backend usa el hostname interno; las URLs firmadas pueden usar el endpoint
// publicado al navegador cuando la aplicación corre dentro de Docker.
const presignClient = new S3Client({
  requestHandler,
  maxAttempts,
  region: process.env.S3_REGION ?? "us-east-1",
  endpoint: process.env.S3_PUBLIC_ENDPOINT ?? process.env.S3_ENDPOINT,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_RUNTIME_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.S3_RUNTIME_SECRET_ACCESS_KEY ?? "",
  },
});
const bucket = process.env.S3_BUCKET ?? "cultura-media";
export async function createPresignedPut(key: string, mimeType: string, size: number) {
  return getSignedUrl(
    presignClient,
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: mimeType,
      IfNoneMatch: "*",
      ContentLength: size,
    }),
    {
      expiresIn: 300,
      signableHeaders: new Set(["content-type", "if-none-match", "content-length"]),
    },
  );
}
export async function objectExists(key: string) {
  try {
    return await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  } catch (error) {
    if (isMissingObject(error)) return null;
    throw new StorageUnavailableError("read");
  }
}
export async function getObject(key: string) {
  return s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
}

/** Descarga un objeto ya limitado por el flujo de upload (máximo 5 MB). */
export async function getObjectBytes(key: string) {
  const result = await getObject(key);
  if (!result.Body) return null;
  return new Uint8Array(await result.Body.transformToByteArray());
}
function storageError(error: unknown, aborted: boolean, phase: "read" | "delete" | "restore") {
  const status =
    error && typeof error === "object" && "$metadata" in error
      ? (error.$metadata as { httpStatusCode?: number })?.httpStatusCode
      : undefined;
  return aborted || status === undefined || status >= 500
    ? new StorageUnavailableError(phase)
    : error;
}
function isMissingObject(error: unknown) {
  return (
    error &&
    typeof error === "object" &&
    "name" in error &&
    (error.name === "NoSuchKey" || error.name === "NotFound")
  );
}
export async function deleteObjectWithBackup(key: string, mediaId: string) {
  const backupKey = `deletion-backups/${mediaId}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), operationTimeoutMs);
  let phase: "read" | "delete" = "read";
  try {
    try {
      await s3.send(
        new CopyObjectCommand({
          Bucket: bucket,
          Key: backupKey,
          CopySource: `${bucket}/${key}`,
        }),
        { abortSignal: controller.signal },
      );
    } catch (error) {
      if (!isMissingObject(error)) throw error;
    }
    phase = "delete";
    await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }), {
      abortSignal: controller.signal,
    });
    return backupKey;
  } catch (error) {
    throw storageError(error, controller.signal.aborted, phase);
  } finally {
    clearTimeout(timer);
  }
}
export async function restoreObject(key: string, backupKey: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), operationTimeoutMs);
  try {
    await s3.send(
      new CopyObjectCommand({
        Bucket: bucket,
        Key: key,
        CopySource: `${bucket}/${backupKey}`,
      }),
      { abortSignal: controller.signal },
    );
  } catch (error) {
    throw storageError(error, controller.signal.aborted, "restore");
  } finally {
    clearTimeout(timer);
  }
}
export async function removeDeletionBackup(backupKey: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), operationTimeoutMs);
  try {
    await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: backupKey }), {
      abortSignal: controller.signal,
    });
  } catch (error) {
    throw storageError(error, controller.signal.aborted, "delete");
  } finally {
    clearTimeout(timer);
  }
}
