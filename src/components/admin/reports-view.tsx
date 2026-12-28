"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatPaise } from "@/lib/money";

interface ReportSummary {
  ordersPlaced: number;
  ordersPaid: number;
  ordersCancelled: number;
  ordersCollected: number;
  grossRevenuePaise: number;
  refundedPaise: number;
  netRevenuePaise: number;
  averageOrderValuePaise: number;
}

interface TopProductRow {
  productId: string;
  name: string;
  quantitySold: number;
  revenuePaise: number;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function thirtyDaysAgoIso(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 30);
  return d.toISOString().slice(0, 10);
}

const inputClass =
  "w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-medium)]/30 bg-[var(--color-cream-bg)] px-3 py-2 text-sm";

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-medium)]/20 bg-white p-4">
      <p className="text-xs text-[var(--color-cocoa-medium)]">{label}</p>
      <p className="mt-1 text-xl font-semibold text-[var(--color-cocoa-dark)]">{value}</p>
    </div>
  );
}

export function ReportsView() {
  const [from, setFrom] = useState(thirtyDaysAgoIso());
  const [to, setTo] = useState(todayIso());
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [topProducts, setTopProducts] = useState<TopProductRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reports/summary?from=${from}&to=${to}`);
      if (!res.ok) throw new Error("Could not load report.");
      const data = await res.json();
      setSummary(data.summary);
      setTopProducts(data.topProducts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load report.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-[var(--color-cocoa-dark)]">From</span>
          <input
            type="date"
            className={inputClass}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-[var(--color-cocoa-dark)]">To</span>
          <input
            type="date"
            className={inputClass}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <Button size="md" onClick={run} disabled={loading}>
          {loading ? "Loading…" : "Run report"}
        </Button>
        <a
          href={`/api/admin/reports/export?from=${from}&to=${to}`}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)] bg-transparent px-5 text-sm font-medium text-[var(--color-cocoa-dark)] transition-colors hover:bg-[var(--color-cocoa-dark)]/5"
        >
          Export orders CSV
        </a>
      </div>

      {error ? <p className="text-sm text-[var(--color-error)]">{error}</p> : null}

      {summary ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Orders placed" value={String(summary.ordersPlaced)} />
            <StatCard label="Orders paid" value={String(summary.ordersPaid)} />
            <StatCard label="Orders collected" value={String(summary.ordersCollected)} />
            <StatCard label="Orders cancelled" value={String(summary.ordersCancelled)} />
            <StatCard
              label="Gross revenue"
              value={formatPaise(summary.grossRevenuePaise)}
            />
            <StatCard label="Refunded" value={formatPaise(summary.refundedPaise)} />
            <StatCard label="Net revenue" value={formatPaise(summary.netRevenuePaise)} />
            <StatCard
              label="Avg order value"
              value={formatPaise(summary.averageOrderValuePaise)}
            />
          </div>

          <div className="overflow-x-auto rounded-[var(--radius-brand)] border border-[var(--color-cocoa-medium)]/20 bg-white">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="bg-[var(--color-cream-bg)] text-left">
                <tr>
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2">Units sold</th>
                  <th className="px-3 py-2">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3 py-6 text-center text-[var(--color-cocoa-medium)]"
                    >
                      No sales in this period.
                    </td>
                  </tr>
                ) : (
                  topProducts.map((p) => (
                    <tr
                      key={p.productId}
                      className="border-t border-[var(--color-cocoa-medium)]/10"
                    >
                      <td className="px-3 py-2">{p.name}</td>
                      <td className="px-3 py-2">{p.quantitySold}</td>
                      <td className="px-3 py-2">{formatPaise(p.revenuePaise)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="text-sm text-[var(--color-cocoa-medium)]">
          Pick a date range and run the report.
        </p>
      )}
    </div>
  );
}
