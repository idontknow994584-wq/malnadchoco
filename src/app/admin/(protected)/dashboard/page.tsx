import type { Metadata } from "next";
import { StatCard } from "@/components/admin/stat-card";
import { formatPaise } from "@/lib/money";
import { getDashboardStats } from "@/services/dashboard.service";

export const metadata: Metadata = { title: "Admin Dashboard" };

export default async function AdminDashboardPage() {
  const stats = await getDashboardStats();
  const maxRevenue = Math.max(1, ...stats.revenueByDay.map((d) => d.revenuePaise));

  return (
    <div>
      <h1 className="mb-6 font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
        Dashboard
      </h1>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Today's orders" value={stats.todayOrderCount} />
        <StatCard label="Today's revenue" value={formatPaise(stats.todayRevenuePaise)} />
        <StatCard label="To prepare" value={stats.toPrepare} />
        <StatCard label="Ready for pickup" value={stats.readyForPickup} />
        <StatCard
          label="Low stock items"
          value={stats.lowStock.length}
          tone={stats.lowStock.length > 0 ? "warning" : "neutral"}
        />
        <StatCard
          label="Overdue pickups"
          value={stats.overduePickups}
          tone={stats.overduePickups > 0 ? "warning" : "neutral"}
        />
        <StatCard label="Payments flagged" value={stats.flaggedPayments} />
      </div>

      <div className="mt-8 rounded-[var(--radius-brand)] bg-white p-4 shadow-[var(--shadow-brand)]">
        <h2 className="mb-4 font-semibold text-[var(--color-ink-text)]">
          Last 7 days revenue
        </h2>
        <div className="flex h-32 items-end gap-2">
          {stats.revenueByDay.map((day) => (
            <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
              <div
                className="w-full rounded-t bg-[var(--color-cocoa-dark)]"
                style={{
                  height: `${Math.max(4, (day.revenuePaise / maxRevenue) * 100)}%`,
                }}
                title={formatPaise(day.revenuePaise)}
              />
              <span className="text-[10px] text-[var(--color-ink-text)]/70">
                {new Date(`${day.date}T00:00:00`).toLocaleDateString("en-IN", {
                  weekday: "short",
                })}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded-[var(--radius-brand)] bg-white p-4 shadow-[var(--shadow-brand)]">
          <h2 className="mb-3 font-semibold text-[var(--color-ink-text)]">
            Today&apos;s pickups by slot
          </h2>
          {stats.todayPickups.length === 0 ? (
            <p className="text-sm text-[var(--color-ink-text)]/60">
              No pickups scheduled today.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-cocoa-dark)]/10 text-sm">
              {stats.todayPickups.map((order) => (
                <li key={order.id} className="flex justify-between py-2">
                  <span>
                    {order.pickupStartSnapshot}–{order.pickupEndSnapshot}
                  </span>
                  <span>{order.orderNumber}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[var(--radius-brand)] bg-white p-4 shadow-[var(--shadow-brand)]">
          <h2 className="mb-3 font-semibold text-[var(--color-ink-text)]">Low stock</h2>
          {stats.lowStock.length === 0 ? (
            <p className="text-sm text-[var(--color-ink-text)]/60">
              Nothing low on stock.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-cocoa-dark)]/10 text-sm">
              {stats.lowStock.map((variant) => (
                <li key={variant.id} className="flex justify-between py-2">
                  <span>
                    {variant.product.name} ({variant.name})
                  </span>
                  <span className="font-medium text-[var(--color-warning)]">
                    {variant.stockQuantity} left
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
