import type { Metadata } from "next";
import { Playfair_Display, Inter } from "next/font/google";
import "./globals.css";

// Build Spec Section 3.2: Playfair Display for headings, Inter for body.
const heading = Playfair_Display({
  variable: "--font-heading",
  subsets: ["latin"],
});

const body = Inter({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Placeholder brand name — see docs/OPEN_INPUTS.md. Update once the
  // owner confirms, and read it from Settings instead once M3 wires up
  // the public settings API.
  title: "Choco Brand",
  description: "Handmade chocolates, pickup only.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
