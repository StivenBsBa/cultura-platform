import { requirePostgresUrlForRole } from "./lib/db/connection-url";

export function register() {
  requirePostgresUrlForRole(process.env.DATABASE_URL, "DATABASE_URL", "cultura_runtime");
}
