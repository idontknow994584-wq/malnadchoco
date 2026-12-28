/**
 * Local-only verification database: PGlite speaking the real Postgres
 * wire protocol over a TCP socket, so `pg`/Prisma can connect to it
 * exactly as they would a real Postgres server. This is NOT part of the
 * production stack (Supabase remains the real Postgres host) — it exists
 * purely so migrations, seeding and the app can be verified end-to-end in
 * this sandboxed dev environment, which has no Docker and no local
 * Postgres install available. Keep for Milestone 9's integration tests.
 *
 * Usage: node scripts/dev-db.mjs
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const port = Number(process.env.DEV_DB_PORT ?? 15432);

const db = new PGlite();
const server = new PGLiteSocketServer({
  db,
  port,
  host: "127.0.0.1",
  // Prisma's pg adapter pools multiple concurrent connections; the
  // socket server defaults to 1 and drops the rest ("server has closed
  // the connection"). Queries are still serialized through PGlite's
  // internal query queue, so this is safe for single-process dev use.
  maxConnections: 10,
});

await server.start();
console.log(
  `dev-db: PGlite listening on postgresql://127.0.0.1:${port}/postgres (no password)`,
);
console.log("dev-db: press Ctrl+C to stop");

process.on("SIGINT", async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
