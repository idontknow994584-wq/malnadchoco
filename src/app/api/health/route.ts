import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Liveness/readiness check (Build Spec Section 18). Never return secrets.
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", database: "connected" });
  } catch {
    return NextResponse.json(
      { status: "error", database: "unreachable" },
      { status: 503 },
    );
  }
}
