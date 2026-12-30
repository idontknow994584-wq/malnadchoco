import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { db } from "@/lib/db";

/**
 * A free-tier Supabase project auto-pauses after 7 days with no activity.
 * This does one trivial read on a schedule well inside that window so the
 * database never goes to sleep — nothing here is meant to do real work.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
      { status: 401 },
    );
  }

  await db.$queryRaw`SELECT 1`;
  return NextResponse.json({ ok: true, pingedAt: new Date().toISOString() });
}
