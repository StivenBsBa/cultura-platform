import "dotenv/config";
import { randomUUID } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import argon2 from "argon2";
import {
  S3Client,
  ListObjectsV2Command,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

const run = randomUUID();
async function execute(command, args, options) {
  const child = spawn(command, args, { ...options, detached: true });
  const stop = () => {
    if (child.pid) process.kill(-child.pid, "SIGTERM");
  };
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  for (const signal of signals) process.on(signal, stop);
  try {
    await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("close", (code, signal) =>
        code === 0 ? resolve() : reject(new Error("Pruebas terminadas con " + (signal ?? code))),
      );
    });
  } finally {
    for (const signal of signals) process.off(signal, stop);
  }
}
const password = randomUUID();
const concurrencyRun = process.argv.includes("--concurrency");
const fullE2ERun = process.argv.length === 2 && !concurrencyRun;
const hasConfiguredAdmin = Boolean(process.env.E2E_ADMIN_EMAIL && process.env.E2E_ADMIN_PASSWORD);
if (Boolean(process.env.E2E_ADMIN_EMAIL) !== Boolean(process.env.E2E_ADMIN_PASSWORD))
  throw Error("Configura ambas variables E2E_ADMIN.");
const email = (role) => `qa-${role}-${run}@example.test`;
const emails = ["creator", "admin", "outsider", "peer", "avatar", "catalog"].map(email);
const sql = (input) =>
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
    { input, encoding: "utf8" },
  ).trim();
const ids = 'SELECT id FROM "User" WHERE email IN (' + emails.map((s) => `'${s}'`).join(",") + ")";
if (sql(ids)) throw Error("Fixture collision");
const existingAdminEmail = sql(
  "SELECT email FROM \"User\" WHERE role='ADMIN' ORDER BY email LIMIT 1",
);
if (
  (concurrencyRun || process.env.E2E_REQUIRE_ADMIN === "1") &&
  existingAdminEmail &&
  !hasConfiguredAdmin
)
  throw Error("An ADMIN account already exists; configure E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.");
const needsAdmin =
  concurrencyRun ||
  fullE2ERun ||
  process.argv.some((arg) =>
    /(?:dashboard-shell|management|media|categories|places|events|users)\.spec/.test(arg),
  );
if (
  needsAdmin &&
  existingAdminEmail &&
  hasConfiguredAdmin &&
  process.env.E2E_ADMIN_EMAIL.trim().toLowerCase() !== existingAdminEmail
)
  throw Error("La cuenta configurada no corresponde a ADMIN.");
if (needsAdmin && existingAdminEmail && !hasConfiguredAdmin)
  console.warn("ADMIN existente sin credenciales E2E. Se omitirán los casos exclusivos de ADMIN.");
const createAdminFixture = needsAdmin && !hasConfiguredAdmin && !existingAdminEmail;
if (createAdminFixture) console.log("Using a disposable ADMIN fixture for E2E tests.");
const directoryRun =
  (hasConfiguredAdmin || createAdminFixture) &&
  (fullE2ERun || process.argv.some((arg) => arg.includes("users.spec")));
const directoryTag = run.replaceAll("-", "").slice(0, 20);
const directoryIds = Array.from(
  { length: 105 },
  (_, i) => "'c" + directoryTag + String(i).padStart(4, "0") + "'",
).join(",");
if (directoryRun && sql('SELECT id FROM "User" WHERE id IN (' + directoryIds + ")"))
  throw Error("Directory fixture collision");
const hash = await argon2.hash(password);
const s3 = new S3Client({
  endpoint: process.env.S3_PUBLIC_ENDPOINT || process.env.S3_ENDPOINT || "http://localhost:9000",
  region: process.env.S3_REGION || "us-east-1",
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  },
});
const Bucket = process.env.S3_BUCKET;
const cityId = "c" + randomUUID().replaceAll("-", "").slice(0, 24);
const regionId = "c" + randomUUID().replaceAll("-", "").slice(0, 24);
const countryId = "c" + randomUUID().replaceAll("-", "").slice(0, 24);
const cat1Id = "c" + randomUUID().replaceAll("-", "").slice(0, 24);
const cat2Id = "c" + randomUUID().replaceAll("-", "").slice(0, 24);
const cat1Slug = `qa-cat-1-${run}`;
const cat2Slug = `qa-cat-2-${run}`;
const geoSlug = `qa-${run}`;
const countryCode = run.replaceAll("-", "").slice(0, 2).toUpperCase();
const artifactFile = `/tmp/cultura-security-${run}.jsonl`;
console.log("E2E run", run);
try {
  sql(
    `INSERT INTO "Country" (id,name,code,slug) VALUES ('${countryId}','QA ${run}','${countryCode}','${geoSlug}'); INSERT INTO "Region" (id,name,slug,"countryId") VALUES ('${regionId}','QA ${run}','${geoSlug}','${countryId}'); INSERT INTO "City" (id,name,slug,"regionId") VALUES ('${cityId}','QA ${run}','${geoSlug}','${regionId}'); INSERT INTO "Category" (id,name,slug,description,"updatedAt") VALUES ('${cat1Id}','QA Categoría 1','${cat1Slug}','Categoría temporal E2E',now()),('${cat2Id}','QA Categoría 2','${cat2Slug}','Segunda categoría temporal E2E',now());`,
  );
  for (const role of ["creator", "outsider", "peer", ...(createAdminFixture ? ["admin"] : [])]) {
    const id = "c" + randomUUID().replaceAll("-", "").slice(0, 24);
    const appRole = {
      creator: "CREATOR",
      outsider: "USER",
      peer: "CREATOR",
      admin: "ADMIN",
    }[role];
    sql(
      `INSERT INTO "User" (id,name,email,"passwordHash",role,"updatedAt") VALUES ('${id}','QA ${role}','${email(role)}','${hash}','${appRole}',now())`,
    );
  }
  if (directoryRun) {
    sql(`INSERT INTO "User"(id,name,email,"passwordHash",role,"updatedAt")
    SELECT 'c${directoryTag}'||lpad(i::text,4,'0'),'Directorio${directoryTag} '||lpad(i::text,3,'0')||' María José Muñoz',
     'qa.list+'||i||'_${directoryTag}@example.test','${hash}',(CASE WHEN i%2=0 THEN 'CREATOR' ELSE 'USER' END)::"Role",now() FROM generate_series(0,104) i`);
  }
  if (!process.argv.includes("--concurrency")) {
    const creatorId = sql(`SELECT id FROM "User" WHERE email='${email("creator")}'`);
    const placeId = "c" + randomUUID().replaceAll("-", "").slice(0, 24);
    const eventId = "c" + randomUUID().replaceAll("-", "").slice(0, 24);
    const occurrenceId = "c" + randomUUID().replaceAll("-", "").slice(0, 24);
    sql(
      `INSERT INTO "Place" (id,name,slug,summary,address,location,status,"cityId","authorId","updatedAt") VALUES ('${placeId}','QA E2E Place ${run}','qa-e2e-place-${run}','Temporary published place for Playwright regressions.','Calle E2E 1',ST_SetSRID(ST_MakePoint(-75.5636, 6.2518), 4326)::geography,'PUBLISHED','${cityId}','${creatorId}',now()); INSERT INTO "Event" (id,name,slug,summary,price,status,"placeId","authorId","updatedAt") VALUES ('${eventId}','QA E2E Event ${run}','qa-e2e-event-${run}','Temporary published event for Playwright regressions.',0,'PUBLISHED','${placeId}','${creatorId}',now()); INSERT INTO "EventOccurrence" (id,"eventId","startsAt","endsAt",timezone,status,"updatedAt") VALUES ('${occurrenceId}','${eventId}','2031-01-01T10:00:00Z','2031-01-01T11:00:00Z','America/Bogota','PUBLISHED',now());`,
    );
  }
  if (
    (fullE2ERun || directoryRun || process.argv.some((arg) => arg.includes("management.spec"))) &&
    (hasConfiguredAdmin || createAdminFixture)
  ) {
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWNgaGAAAAEEAIEl6+oTAAAAAElFTkSuQmCC",
      "base64",
    );
    const creatorId = sql(`SELECT id FROM "User" WHERE email='${email("creator")}'`);
    for (let index = 0; index < 2; index++) {
      const mediaId = "c" + randomUUID().replaceAll("-", "").slice(0, 24);
      const objectKey = `users/${creatorId}/unattached/${randomUUID()}.png`;
      await s3.send(
        new PutObjectCommand({ Bucket, Key: objectKey, Body: png, ContentType: "image/png" }),
      );
      const url = `/api/v1/uploads/object?key=${encodeURIComponent(objectKey)}`;
      sql(
        `INSERT INTO "MediaAsset" (id,url,"objectKey","mimeType",size,width,height,provider,"ownerId") VALUES ('${mediaId}','${url}','${objectKey}','image/png',${png.length},1,1,'RUSTFS','${creatorId}')`,
      );
    }
  }
  if (process.argv.includes("--concurrency")) {
    await execute("python3", ["tests/security/concurrency.py"], {
      stdio: "inherit",
      env: {
        ...process.env,
        SECURITY_CREATOR_EMAIL: email("creator"),
        SECURITY_TEST_PASSWORD: password,
        SECURITY_OUTSIDER_EMAIL: email("outsider"),
        SECURITY_TEST_CITY_ID: cityId,
        SECURITY_ADMIN_EMAIL: createAdminFixture
          ? email("admin")
          : (process.env.E2E_ADMIN_EMAIL ?? email("admin")),
        SECURITY_ADMIN_PASSWORD: createAdminFixture
          ? password
          : (process.env.E2E_ADMIN_PASSWORD ?? password),
        SECURITY_TEST_ARTIFACT_FILE: artifactFile,
      },
    });
  } else
    await execute(
      "node_modules/.bin/playwright",
      ["test", "--workers=1", ...process.argv.slice(2)],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          E2E_DIRECTORY_TAG: directoryRun ? directoryTag : "",
          PLAYWRIGHT_BASE_URL: "http://localhost:3000",
          E2E_WRITE_TEST_DATA: "1",
          ...(createAdminFixture
            ? { E2E_ADMIN_EMAIL: email("admin"), E2E_ADMIN_PASSWORD: password }
            : {}),
          E2E_LOGIN_EMAIL: email("creator"),
          E2E_LOGIN_PASSWORD: password,
          E2E_OUTSIDER_EMAIL: email("outsider"),
          E2E_PEER_EMAIL: email("peer"),
          E2E_AVATAR_EMAIL: email("avatar"),
          E2E_CATALOG_EMAIL: email("catalog"),
          E2E_CATEGORY_SLUG: cat1Slug,
        },
      },
    );
} finally {
  const artifacts = (existsSync(artifactFile) ? readFileSync(artifactFile, "utf8") : "")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  const owners = sql(ids).split("\n").filter(Boolean);
  const ownerSet = new Set(owners);
  const objectKeys = new Set();
  const mediaIds = new Set();
  for (const artifact of artifacts) {
    if (artifact.objectKey) {
      const match = /^(users|events|places|categories)\/([a-z0-9]+)\/.+$/i.exec(artifact.objectKey);
      if (!match || !ownerSet.has(match[2])) throw Error("Unexpected security test object key");
      objectKeys.add(artifact.objectKey);
    }
    if (artifact.mediaId) {
      if (!/^c[a-z0-9]{24}$/i.test(artifact.mediaId))
        throw Error("Unexpected security test media ID");
      mediaIds.add(artifact.mediaId);
    }
  }
  for (const id of owners) {
    if (!/^c[a-z0-9]+$/.test(id)) throw Error("Unexpected fixture ID");
    for (const folder of ["users", "events", "places", "categories"]) {
      const Prefix = folder + "/" + id + "/";
      const page = await s3.send(new ListObjectsV2Command({ Bucket, Prefix }));
      if (page.IsTruncated) throw Error("Unexpected number of fixture objects");
      for (const { Key } of page.Contents ?? [])
        await s3.send(new DeleteObjectCommand({ Bucket, Key }));
      if (page.Contents?.length) {
        const remaining = await s3.send(new ListObjectsV2Command({ Bucket, Prefix, MaxKeys: 1 }));
        if (remaining.Contents?.length) throw Error("Fixture object cleanup incomplete");
      }
    }
  }
  for (const Key of objectKeys) await s3.send(new DeleteObjectCommand({ Bucket, Key }));
  for (const id of mediaIds)
    await s3.send(new DeleteObjectCommand({ Bucket, Key: `deletion-backups/${id}` }));
  const targets = directoryRun ? ids + " UNION SELECT unnest(ARRAY[" + directoryIds + "])" : ids;
  const audited = sql(
    `SELECT count(*) FROM "AuditLog" WHERE entity='USER' AND "entityId" IN (${targets})`,
  );
  sql(`BEGIN;
    DELETE FROM "AuditLog" WHERE
     ("entity"='USER' AND "entityId" IN (${targets})) OR
     ("entity"='EVENT' AND "entityId" IN (SELECT id FROM "Event" WHERE "authorId" IN (${targets}))) OR
     ("entity"='PLACE' AND "entityId" IN (SELECT id FROM "Place" WHERE "authorId" IN (${targets}))) OR
     "actorId" IN (${targets});
    DELETE FROM "Event" WHERE "authorId" IN (${targets});
    DELETE FROM "Place" WHERE "authorId" IN (${targets});
    DELETE FROM "MediaAsset" WHERE "ownerId" IN (${targets});
    DELETE FROM "User" WHERE id IN (${targets});
    DELETE FROM "Category" WHERE id IN ('${cat1Id}','${cat2Id}');
    DELETE FROM "City" WHERE id='${cityId}';
    DELETE FROM "Region" WHERE id='${regionId}';
    DELETE FROM "Country" WHERE id='${countryId}';
    COMMIT;`);
  if (audited !== "0") console.log("Cleaned account audit entries", audited);
  if (sql(ids) || (directoryRun && sql('SELECT id FROM "User" WHERE id IN (' + directoryIds + ")")))
    throw Error("Fixture cleanup incomplete");
  rmSync(artifactFile, { force: true });
  console.log("Cleaned E2E run", run);
}
