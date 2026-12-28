import { db } from "@/lib/db";
import type { PaymentStatus } from "@prisma/client";

/** Orders that were ever paid for, even if later (partially) refunded. */
const PAID_STATUSES: PaymentStatus[] = ["SUCCESS", "PARTIALLY_REFUNDED", "REFUNDED"];

export interface ReportRange {
  from: Date;
  to: Date;
}

export interface ReportSummary {
  ordersPlaced: number;
  ordersPaid: number;
  ordersCancelled: number;
  ordersCollected: number;
  grossRevenuePaise: number;
  refundedPaise: number;
  netRevenuePaise: number;
  averageOrderValuePaise: number;
}

export async function getReportSummary({
  from,
  to,
}: ReportRange): Promise<ReportSummary> {
  const dateFilter = { createdAt: { gte: from, lte: to } };

  const [ordersPlaced, paidOrders, ordersCancelled, ordersCollected, refunds] =
    await Promise.all([
      db.order.count({ where: dateFilter }),
      db.order.findMany({
        where: { ...dateFilter, paymentStatus: { in: PAID_STATUSES } },
        select: { totalPaise: true },
      }),
      db.order.count({
        where: { orderStatus: "CANCELLED", cancelledAt: { gte: from, lte: to } },
      }),
      db.order.count({
        where: { orderStatus: "COLLECTED", collectedAt: { gte: from, lte: to } },
      }),
      db.refund.aggregate({
        where: { status: "PROCESSED", createdAt: { gte: from, lte: to } },
        _sum: { amountPaise: true },
      }),
    ]);

  const grossRevenuePaise = paidOrders.reduce((sum, o) => sum + o.totalPaise, 0);
  const refundedPaise = refunds._sum.amountPaise ?? 0;

  return {
    ordersPlaced,
    ordersPaid: paidOrders.length,
    ordersCancelled,
    ordersCollected,
    grossRevenuePaise,
    refundedPaise,
    netRevenuePaise: grossRevenuePaise - refundedPaise,
    averageOrderValuePaise:
      paidOrders.length > 0 ? Math.round(grossRevenuePaise / paidOrders.length) : 0,
  };
}

export interface TopProductRow {
  productId: string;
  name: string;
  quantitySold: number;
  revenuePaise: number;
}

export async function getTopProducts(
  { from, to }: ReportRange,
  limit = 10,
): Promise<TopProductRow[]> {
  const grouped = await db.orderItem.groupBy({
    by: ["productId"],
    where: {
      order: {
        createdAt: { gte: from, lte: to },
        paymentStatus: { in: PAID_STATUSES },
      },
    },
    _sum: { quantity: true, lineTotalPaise: true },
    orderBy: { _sum: { lineTotalPaise: "desc" } },
    take: limit,
  });

  if (grouped.length === 0) return [];

  const products = await db.product.findMany({
    where: { id: { in: grouped.map((g) => g.productId) } },
    select: { id: true, name: true },
  });
  const nameById = new Map(products.map((p) => [p.id, p.name]));

  return grouped.map((g) => ({
    productId: g.productId,
    name: nameById.get(g.productId) ?? "(deleted product)",
    quantitySold: g._sum.quantity ?? 0,
    revenuePaise: g._sum.lineTotalPaise ?? 0,
  }));
}

export interface OrderExportRow {
  orderNumber: string;
  createdAt: Date;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderStatus: string;
  paymentStatus: string;
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  totalPaise: number;
  pickupDateSnapshot: Date;
  collectedAt: Date | null;
}

export async function getOrdersForExport({
  from,
  to,
}: ReportRange): Promise<OrderExportRow[]> {
  return db.order.findMany({
    where: { createdAt: { gte: from, lte: to } },
    orderBy: { createdAt: "asc" },
    select: {
      orderNumber: true,
      createdAt: true,
      customerName: true,
      customerEmail: true,
      customerPhone: true,
      orderStatus: true,
      paymentStatus: true,
      subtotalPaise: true,
      discountPaise: true,
      taxPaise: true,
      totalPaise: true,
      pickupDateSnapshot: true,
      collectedAt: true,
    },
  });
}
