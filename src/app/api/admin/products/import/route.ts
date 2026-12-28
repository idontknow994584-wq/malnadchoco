import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import {
  commitCsvImport,
  parseAndValidateCsv,
} from "@/services/admin/csv-import.service";

const bodySchema = z.object({
  csv: z.string().min(1),
  commit: z.boolean().default(false),
});

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  let session;
  try {
    session = await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Send CSV text.");
  }

  const preview = await parseAndValidateCsv(parsed.data.csv);
  const hasErrors = preview.some((r) => r.errors.length > 0);

  if (!parsed.data.commit || hasErrors) {
    return NextResponse.json({ preview, committed: false });
  }

  const summary = await commitCsvImport(parsed.data.csv);
  await writeAuditLog({
    adminId: session.adminId,
    action: "product.csv_import",
    entityType: "Product",
    metadata: { ...summary },
  });
  return NextResponse.json({ preview, committed: true, summary });
}
