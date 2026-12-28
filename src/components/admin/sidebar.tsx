"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { AdminRole } from "@prisma/client";

const NAV_ITEMS: { href: string; label: string; minRole: AdminRole }[] = [
  { href: "/admin/dashboard", label: "Dashboard", minRole: "STAFF" },
  { href: "/admin/orders", label: "Orders", minRole: "STAFF" },
  { href: "/admin/scan", label: "Scan pickup", minRole: "STAFF" },
  { href: "/admin/inventory", label: "Inventory", minRole: "STAFF" },
  { href: "/admin/products", label: "Products", minRole: "MANAGER" },
  { href: "/admin/categories", label: "Categories", minRole: "MANAGER" },
  { href: "/admin/pickup", label: "Pickup settings", minRole: "MANAGER" },
  { href: "/admin/banners", label: "Banners & content", minRole: "MANAGER" },
  { href: "/admin/reports", label: "Reports", minRole: "MANAGER" },
  { href: "/admin/settings", label: "Settings", minRole: "OWNER" },
  { href: "/admin/users", label: "Users & audit log", minRole: "OWNER" },
];

const ROLE_RANK: Record<AdminRole, number> = { STAFF: 1, MANAGER: 2, OWNER: 3 };

export function Sidebar({ role, name }: { role: AdminRole; name: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  const visibleItems = NAV_ITEMS.filter(
    (item) => ROLE_RANK[role] >= ROLE_RANK[item.minRole],
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Toggle menu"
        className="fixed left-4 top-4 z-50 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-cocoa-dark)] text-white md:hidden"
      >
        ☰
      </button>

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform bg-[var(--color-cocoa-dark)] p-4 text-[var(--color-cream-bg)] transition-transform md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-6 px-2">
          <p className="font-[family-name:var(--font-heading)] text-lg font-semibold">
            Admin
          </p>
          <p className="text-xs opacity-70">
            {name} · {role}
          </p>
        </div>
        <nav className="flex flex-col gap-1">
          {visibleItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={`rounded-[var(--radius-brand)] px-3 py-2 text-sm ${
                pathname?.startsWith(item.href)
                  ? "bg-white/15 font-semibold"
                  : "hover:bg-white/10"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          onClick={logout}
          className="mt-6 w-full rounded-[var(--radius-brand)] px-3 py-2 text-left text-sm opacity-80 hover:bg-white/10 hover:opacity-100"
        >
          Log out
        </button>
      </aside>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}
    </>
  );
}
