import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { requirePostgresUrlForRole } from "./connection-url";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const connectionString = requirePostgresUrlForRole(
  process.env.DATABASE_URL,
  "DATABASE_URL",
  "cultura_runtime",
);

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
