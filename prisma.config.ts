import "dotenv/config";
import { defineConfig, env } from "prisma/config";
import { requirePostgresUrlForRole } from "./lib/db/connection-url";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: {
    url: requirePostgresUrlForRole(
      env("MIGRATION_DATABASE_URL"),
      "MIGRATION_DATABASE_URL",
      "cultura_migrator",
    ),
  },
});
