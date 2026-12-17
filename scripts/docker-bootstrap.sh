#!/bin/sh
set -eu

if [ -z "${MIGRATION_DATABASE_URL:-}" ]; then
  echo "MIGRATION_DATABASE_URL must be set." >&2
  exit 1
fi

runtime_external=${EXTERNAL_RUNTIME_DATABASE_CONFIGURED:-false}
migration_external=${EXTERNAL_MIGRATION_DATABASE_URL:-}
if [ "$runtime_external" = "true" ] && [ -z "$migration_external" ]; then
  echo "Both external PostgreSQL URLs must be configured together." >&2
  exit 1
fi
if [ "$runtime_external" != "true" ] && [ -n "$migration_external" ]; then
  echo "Both external PostgreSQL URLs must be configured together." >&2
  exit 1
fi

if [ -n "${EXTERNAL_MIGRATION_DATABASE_URL:-}" ]; then
  if [ "$MIGRATION_DATABASE_URL" != "$EXTERNAL_MIGRATION_DATABASE_URL" ]; then
    echo "External migration URL does not match the bootstrap migration URL." >&2
    exit 1
  fi
  echo "Using the configured external migration database."
else
  echo "Using the configured local migration database."
fi

node scripts/assert-database-role.mjs MIGRATION_DATABASE_URL cultura_migrator

echo "Applying Prisma migrations..."
if ! npx prisma migrate deploy; then
  echo "Prisma migration failed; application startup is aborted." >&2
  exit 1
fi

echo "Applying runtime grants to the migration database..."
node scripts/apply-runtime-grants.mjs

echo "Database bootstrap completed."
