import { apiError } from "@/lib/api-error";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { getOrdersForExport } from "@/services/admin/reports.service";
import { toCsv } from "@/lib/csv";
import { paiseToRupees } from "@/lib/money";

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
  let session;
  try {
    session = await requireCapability("reports.view");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const params = new URL(request.url).searchParams;
  const range = parseRange(params);
  if (!range) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Query params 'from' and 'to' (YYYY-MM-DD) are required.",
    );
  }

  const orders = await getOrdersForExport(range);
  const csv = toCsv(
    [
      "Order number",
      "Placed at",
      "Customer name",
      "Customer email",
      "Customer phone",
      "Order status",
      "Payment status",
      "Subtotal (INR)",
      "Discount (INR)",
      "Tax (INR)",
      "Total (INR)",
      "Pickup date",
      "Collected at",
    ],
    orders.map((o) => [
      o.orderNumber,
      o.createdAt.toISOString(),
      o.customerName,
      o.customerEmail,
      o.customerPhone,
      o.orderStatus,
      o.paymentStatus,
      paiseToRupees(o.subtotalPaise).toFixed(2),
      paiseToRupees(o.discountPaise).toFixed(2),
      paiseToRupees(o.taxPaise).toFixed(2),
      paiseToRupees(o.totalPaise).toFixed(2),
      o.pickupDateSnapshot.toISOString().slice(0, 10),
      o.collectedAt ? o.collectedAt.toISOString() : "",
    ]),
  );

  await writeAuditLog({
    adminId: session.adminId,
    action: "reports.export",
    entityType: "Order",
    metadata: { from: params.get("from"), to: params.get("to"), rowCount: orders.length },
  });

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orders-${params.get("from")}-to-${params.get("to")}.csv"`,
    },
  });
}
