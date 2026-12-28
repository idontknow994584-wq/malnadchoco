import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "@/lib/env";

// Prisma 7 requires a driver adapter for direct connections (no more
// `datasourceUrl` on the constructor). The app always talks to the pooled
// connection string (DATABASE_URL, ?pgbouncer=true) — the direct
// connection (DIRECT_URL) is only used by the Prisma CLI for migrations,
// configured separately in prisma.config.ts.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
