"use client";

import Link from "next/link";
import { useState } from "react";

export function MobileNav({ links }: { links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="sm:hidden">
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-ink-text)] hover:bg-[var(--color-cocoa-dark)]/5"
      >
        {open ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M5 5l14 14M19 5 5 19"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4 6h16M4 12h16M4 18h16"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        )}
      </button>

      {open && (
        <nav
          aria-label="Main"
          className="absolute inset-x-0 top-16 border-b border-[var(--color-cocoa-dark)]/10 bg-[var(--color-cream-bg)] px-4 py-2 shadow-[var(--shadow-brand)]"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block border-b border-[var(--color-cocoa-dark)]/5 py-3 text-sm font-medium text-[var(--color-ink-text)] last:border-b-0"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
