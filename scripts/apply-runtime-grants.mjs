import { readFile } from "node:fs/promises";
import pg from "pg";

const connectionString = process.env.MIGRATION_DATABASE_URL;
if (!connectionString) throw new Error("MIGRATION_DATABASE_URL is required");

let connectionUrl;
try {
  connectionUrl = new URL(connectionString);
} catch {
  throw new Error("MIGRATION_DATABASE_URL must be a valid PostgreSQL URL");
}
let connectionRole;
try {
  connectionRole = decodeURIComponent(connectionUrl.username);
} catch {
  throw new Error("MIGRATION_DATABASE_URL must contain a valid PostgreSQL username");
}
if (
  !["postgres:", "postgresql:"].includes(connectionUrl.protocol) ||
  connectionRole !== "cultura_migrator"
) {
  throw new Error("MIGRATION_DATABASE_URL must use PostgreSQL role cultura_migrator");
}

const client = new pg.Client({ connectionString });
await client.connect();
try {
  const { rows } = await client.query("SELECT current_user AS role");
  if (rows[0]?.role !== "cultura_migrator") {
    throw new Error("Runtime grants require an active cultura_migrator connection");
  }
  await client.query(
    await readFile(new URL("../docker/postgres-runtime-grants.sql", import.meta.url), "utf8"),
  );
} finally {
  await client.end();
}
