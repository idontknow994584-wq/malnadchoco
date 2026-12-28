import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "Admin Login" };

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-cream-bg)] px-4">
      <div className="w-full max-w-sm rounded-[var(--radius-brand)] bg-white p-6 shadow-[var(--shadow-brand)]">
        <h1 className="mb-6 font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
          Admin sign in
        </h1>
        <LoginForm />
      </div>
    </div>
  );
}
