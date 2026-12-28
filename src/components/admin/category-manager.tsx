"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Category } from "@prisma/client";

export function CategoryManager({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createCategory(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error?.message ?? "Couldn't create category.");
      }
      setName("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(category: Category) {
    await fetch(`/api/admin/categories/${category.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !category.isActive }),
    });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={createCategory} className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category name"
          required
          className="flex-1 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
        />
        <Button type="submit" disabled={submitting}>
          Add
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-[var(--color-error)]">
          {error}
        </p>
      )}

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--color-cocoa-dark)]/10 text-left text-xs uppercase text-[var(--color-ink-text)]/70">
            <th className="py-2">Name</th>
            <th className="py-2">Slug</th>
            <th className="py-2">Status</th>
            <th className="py-2"></th>
          </tr>
        </thead>
        <tbody>
          {categories.map((category) => (
            <tr key={category.id} className="border-b border-[var(--color-cocoa-dark)]/5">
              <td className="py-2">{category.name}</td>
              <td className="py-2 text-[var(--color-ink-text)]/60">{category.slug}</td>
              <td className="py-2">
                <Badge tone={category.isActive ? "success" : "neutral"}>
                  {category.isActive ? "Active" : "Hidden"}
                </Badge>
              </td>
              <td className="py-2 text-right">
                <button
                  type="button"
                  onClick={() => toggleActive(category)}
                  className="text-xs underline underline-offset-4"
                >
                  {category.isActive ? "Hide" : "Unhide"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
