import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { getReportSummary, getTopProducts } from "@/services/admin/reports.service";

function parseRange(params: URLSearchParams): { from: Date; to: Date } | null {
  const fromRaw = params.get("from");
  const toRaw = params.get("to");
  if (!fromRaw || !toRaw) return null;
  const from = new Date(`${fromRaw}T00:00:00.000Z`);
  const to = new Date(`${toRaw}T23:59:59.999Z`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null;
  return { from, to };
}

export async function GET(request: Request) {
  try {
    await requireCapability("reports.view");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const range = parseRange(new URL(request.url).searchParams);
  if (!range) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Query params 'from' and 'to' (YYYY-MM-DD) are required.",
    );
  }

  const [summary, topProducts] = await Promise.all([
    getReportSummary(range),
    getTopProducts(range, 10),
  ]);
  return NextResponse.json({ summary, topProducts });
}
