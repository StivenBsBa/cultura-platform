// Local, read-only inventory. Does not print credentials, names or object URLs.
import "dotenv/config";
import { execFileSync } from "node:child_process";
import { ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
const db = JSON.parse(
  execFileSync(
    "docker",
    [
      "compose",
      "exec",
      "-T",
      "postgres",
      "psql",
      "-XAtq",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      process.env.POSTGRES_USER,
      "-d",
      process.env.POSTGRES_DB || "cultura_platform",
    ],
    {
      encoding: "utf8",
      input: `
WITH docs AS (SELECT content,"coverMediaId" FROM "Event" UNION ALL SELECT content,"coverMediaId" FROM "Place"),
refs AS (SELECT "coverMediaId" AS id FROM docs WHERE "coverMediaId" IS NOT NULL
UNION ALL SELECT jsonb_path_query(content,'$.** ? (@.type == "image")')->'attrs'->>'mediaId' FROM docs)
SELECT json_build_object(
'assets',(SELECT json_agg(json_build_object('id',id,'key',"objectKey",'url',url,'size',size)) FROM "MediaAsset"),
'brokenContent',(SELECT count(*) FROM refs r LEFT JOIN "MediaAsset" m ON m.id=r.id WHERE m.id IS NULL),
'brokenAvatars',(SELECT count(*) FROM "User" u WHERE image LIKE '/api/v1/uploads/object%' AND NOT EXISTS(SELECT 1 FROM "MediaAsset" m WHERE m.url=u.image)),
'deleting',(SELECT count(*) FROM "MediaAsset" WHERE "deletionState"='DELETING'),
'stale',(SELECT count(*) FROM "MediaAsset" WHERE "deletionState"='DELETING' AND ("deletionStartedAt" IS NULL OR "deletionStartedAt" < now() AT TIME ZONE 'UTC' - interval '1 minute')));
`,
    },
  ),
);
const s3 = new S3Client({
  endpoint: process.env.S3_PUBLIC_ENDPOINT || process.env.S3_ENDPOINT || "http://localhost:9000",
  forcePathStyle: true,
  region: process.env.S3_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  },
});
const files = new Map();
let token;
do {
  const page = await s3.send(
    new ListObjectsV2Command({ Bucket: process.env.S3_BUCKET, ContinuationToken: token }),
  );
  for (const file of page.Contents ?? []) files.set(file.Key, file);
  token = page.NextContinuationToken;
} while (token);
const report = {
  records: db.assets?.length ?? 0,
  objects: files.size,
  missing: [],
  sizeMismatch: [],
  external: 0,
  backups: 0,
  unregistered: 0,
  olderThan24h: 0,
  brokenContent: db.brokenContent,
  brokenAvatars: db.brokenAvatars,
  deleting: db.deleting,
  stale: db.stale,
};
for (const item of db.assets ?? []) {
  const key = item.key ?? new URL(item.url, "http://localhost:3000").searchParams.get("key");
  if (!key) {
    report.external++;
    continue;
  }
  const file = files.get(key);
  if (!file) report.missing.push(item.id);
  else if (item.size !== null && item.size !== file.Size) report.sizeMismatch.push(item.id);
  files.delete(key);
}
for (const [key, file] of files) {
  if (key.startsWith("deletion-backups/")) report.backups++;
  else {
    report.unregistered++;
    if (Date.now() - file.LastModified.getTime() > 86400000) report.olderThan24h++;
  }
}
console.log(JSON.stringify(report));
