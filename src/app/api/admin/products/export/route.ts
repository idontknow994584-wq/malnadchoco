import { apiError } from "@/lib/api-error";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listProductsAdmin } from "@/services/admin/product.service";
import { toCsvExport } from "@/services/admin/csv-import.service";

export async function GET() {
  try {
    await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const products = await listProductsAdmin({});
  const csv = toCsvExport(products);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="products.csv"',
    },
  });
}
