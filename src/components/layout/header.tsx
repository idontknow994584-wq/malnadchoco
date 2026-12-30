import Image from "next/image";
import Link from "next/link";
import type { PublicSettings } from "@/services/content.service";
import { MobileNav } from "./mobile-nav";

const navLinks = [
  { href: "/products", label: "Shop" },
  { href: "/categories", label: "Categories" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function Header({
  settings,
  cartItemCount,
}: {
  settings: PublicSettings;
  cartItemCount: number;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-cocoa-dark)]/10 bg-[var(--color-cream-bg)]/95 backdrop-blur relative">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center font-[family-name:var(--font-heading)] text-xl font-semibold text-[var(--color-cocoa-dark)]"
        >
          {settings.logoUrl ? (
            <Image
              src={settings.logoUrl}
              alt={settings.brandName}
              width={160}
              height={64}
              priority
              className="h-10 w-auto"
            />
          ) : (
            settings.brandName
          )}
        </Link>

        <nav aria-label="Main" className="hidden gap-6 sm:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[var(--color-ink-text)] hover:text-[var(--color-cocoa-dark)]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-4">
          <Link
            href="/search"
            aria-label="Search"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-ink-text)] hover:bg-[var(--color-cocoa-dark)]/5"
          >
            <SearchIcon />
          </Link>
          <Link
            href="/cart"
            aria-label={`Cart${cartItemCount > 0 ? `, ${cartItemCount} item${cartItemCount === 1 ? "" : "s"}` : ""}`}
            className="relative flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-ink-text)] hover:bg-[var(--color-cocoa-dark)]/5"
          >
            <CartIcon />
            {cartItemCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-cocoa-dark)] px-1 text-[10px] font-semibold text-white">
                {cartItemCount}
              </span>
            )}
          </Link>
          <MobileNav links={navLinks} />
        </div>
      </div>
    </header>
  );
}

function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
      <path
        d="m20 20-3.5-3.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 4h2l2.4 12.4a2 2 0 0 0 2 1.6h7.2a2 2 0 0 0 2-1.6L20 8H6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="21" r="1.5" fill="currentColor" />
      <circle cx="17" cy="21" r="1.5" fill="currentColor" />
    </svg>
  );
}
