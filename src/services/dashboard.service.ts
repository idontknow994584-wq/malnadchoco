import { io } from "next/cache";
import { db } from "@/lib/db";

/** Build Spec Section 13.1 dashboard cards. */
export async function getDashboardStats() {
  // Always request-time data, never cached — see docs/ADDENDA.md's Cache
  // Components note.
  await io();
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

  const [
    todayOrders,
    toPrepare,
    readyForPickup,
    todayPickups,
    lowStockVariants,
    overduePickups,
    flaggedPayments,
  ] = await Promise.all([
    db.order.findMany({
      where: {
        createdAt: { gte: todayStart, lt: todayEnd },
        orderStatus: { not: "CANCELLED" },
      },
    }),
    db.order.count({ where: { orderStatus: "CONFIRMED" } }),
    db.order.count({ where: { orderStatus: "READY_FOR_PICKUP" } }),
    db.order.findMany({
      where: {
        pickupDateSnapshot: { gte: todayStart, lt: todayEnd },
        orderStatus: { notIn: ["CANCELLED", "EXPIRED"] },
      },
      orderBy: { pickupStartSnapshot: "asc" },
    }),
    db.productVariant.findMany({
      where: { trackInventory: true, isActive: true, deletedAt: null },
      include: { product: true },
    }),
    db.order.count({
      where: {
        orderStatus: "READY_FOR_PICKUP",
        pickupDateSnapshot: { lt: todayStart },
      },
    }),
    db.payment.count({ where: { status: "FAILED" } }),
  ]);

  const todayRevenuePaise = todayOrders
    .filter(
      (o) => o.paymentStatus === "SUCCESS" || o.paymentStatus === "PARTIALLY_REFUNDED",
    )
    .reduce((sum, o) => sum + o.totalPaise, 0);

  const lowStock = lowStockVariants.filter((v) => v.stockQuantity <= v.lowStockThreshold);

  // 7-day revenue (confirmed-or-later, non-cancelled orders).
  const sevenDaysAgo = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
  const recentOrders = await db.order.findMany({
    where: {
      createdAt: { gte: sevenDaysAgo },
      orderStatus: { notIn: ["PENDING_PAYMENT", "CANCELLED", "EXPIRED"] },
    },
    select: { createdAt: true, totalPaise: true },
  });
  const revenueByDay: { date: string; revenuePaise: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date(todayStart.getTime() - i * 24 * 60 * 60 * 1000);
    const dayEnd = new Date(day.getTime() + 24 * 60 * 60 * 1000);
    const revenuePaise = recentOrders
      .filter((o) => o.createdAt >= day && o.createdAt < dayEnd)
      .reduce((sum, o) => sum + o.totalPaise, 0);
    revenueByDay.push({ date: day.toISOString().slice(0, 10), revenuePaise });
  }

  return {
    todayOrderCount: todayOrders.length,
    todayRevenuePaise,
    toPrepare,
    readyForPickup,
    todayPickups,
    lowStock,
    overduePickups,
    flaggedPayments,
    revenueByDay,
  };
}
