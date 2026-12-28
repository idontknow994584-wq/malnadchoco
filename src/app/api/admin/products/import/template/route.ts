import { apiError } from "@/lib/api-error";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { csvTemplate } from "@/services/admin/csv-import.service";

export async function GET() {
  try {
    await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  return new Response("\uFEFF" + csvTemplate(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="product-import-template.csv"',
    },
  });
}
