import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Prisma 7 moved connection URLs out of schema.prisma. The Prisma CLI
// (migrate, db push, studio) uses the URL configured here. We point the
// CLI at DIRECT_URL — migrations need a direct connection, not the
// pgbouncer-pooled one the app uses at runtime (Build Spec Section 4).
// The app itself connects separately via a driver adapter on DATABASE_URL
// — see src/lib/db.ts.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "npx tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DIRECT_URL"),
  },
});
