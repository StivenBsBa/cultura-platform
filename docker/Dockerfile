# syntax=docker/dockerfile:1
FROM node:24.22.3-bookworm-slim AS base

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --gid 10001 cultura \
  && useradd \
  --uid 10001 \
  --gid cultura \
  --create-home \
  --shell /usr/sbin/nologin \
  cultura


FROM base AS deps

COPY package*.json ./

RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund


FROM base AS builder

ARG NEXT_PUBLIC_MAP_STYLE_URL

COPY --from=deps /app/node_modules ./node_modules

COPY package*.json ./

COPY . .

RUN MIGRATION_DATABASE_URL="postgresql://cultura_migrator:build-only@postgres:5432/cultura_platform?schema=public" \
  npm run db:generate

RUN DATABASE_URL="postgresql://cultura_runtime:build-only@postgres:5432/cultura_platform?schema=public" \
  MIGRATION_DATABASE_URL="postgresql://cultura_migrator:build-only@postgres:5432/cultura_platform?schema=public" \
  npm run build


FROM base AS bootstrap

COPY package.json package-lock.json ./

# Mantiene las versiones del lockfile principal y conserva solo Prisma CLI, grants y provisión manual de ADMIN.
RUN --mount=type=cache,target=/root/.npm <<'SH'
set -eu
node <<'JS'
const fs = require("node:fs");
const { packages } = require("./package-lock.json");
const names = ["@prisma/adapter-pg", "@prisma/client", "argon2", "dotenv", "pg", "prisma"];
const dependencies = Object.fromEntries(
  names.map((name) => [name, packages["node_modules/" + name].version]),
);
fs.writeFileSync("package.json", JSON.stringify({
  name: "cultura-platform-bootstrap",
  overrides: require("./package.json").overrides,
  private: true,
  dependencies,
}));
JS
npm install --package-lock-only --offline --ignore-scripts --no-audit --no-fund
npm ci --omit=dev --no-audit --no-fund
SH

COPY --chown=cultura:cultura prisma ./prisma
COPY --chown=cultura:cultura lib/db/connection-url.ts ./lib/db/connection-url.ts
COPY --chown=cultura:cultura prisma.config.ts tsconfig.json ./
COPY --chmod=755 --chown=cultura:cultura scripts/docker-bootstrap.sh ./scripts/docker-bootstrap.sh
COPY --chown=cultura:cultura scripts/assert-database-role.mjs ./scripts/assert-database-role.mjs
COPY --chown=cultura:cultura scripts/apply-runtime-grants.mjs ./scripts/apply-runtime-grants.mjs
COPY --chown=cultura:cultura scripts/create-admin.mjs ./scripts/create-admin.mjs
COPY --chown=cultura:cultura docker/postgres-runtime-grants.sql ./docker/postgres-runtime-grants.sql

RUN MIGRATION_DATABASE_URL="postgresql://cultura_migrator:build-only@postgres:5432/cultura_platform?schema=public" \
  ./node_modules/.bin/prisma generate

USER cultura

CMD ["/app/scripts/docker-bootstrap.sh"]


FROM base AS runner

ENV NODE_ENV=production

ENV PORT=3000

ENV HOSTNAME=0.0.0.0

COPY --from=builder --chown=cultura:cultura /app/public ./public

COPY --from=builder --chown=cultura:cultura /app/.next/standalone ./

COPY --from=builder --chown=cultura:cultura /app/.next/static ./.next/static

COPY --chown=cultura:cultura scripts/assert-database-role.mjs ./scripts/assert-database-role.mjs

USER cultura

EXPOSE 3000

CMD ["sh", "-c", "node scripts/assert-database-role.mjs DATABASE_URL cultura_runtime && exec node server.js"]
