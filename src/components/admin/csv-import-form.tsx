"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { RowResult } from "@/services/admin/csv-import.service";

export function CsvImportForm() {
  const router = useRouter();
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<RowResult[] | null>(null);
  const [summary, setSummary] = useState<{
    productsCreated: number;
    productsUpdated: number;
    variantsCreated: number;
    variantsUpdated: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    const text = await file.text();
    setCsv(text);
    setFileName(file.name);
    setPreview(null);
    setSummary(null);
    setError(null);
  }

  async function runDryRun() {
    if (!csv) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv, commit: false }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Preview failed.");
      setPreview(body.preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  async function commitImport() {
    if (!csv) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv, commit: true }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Import failed.");
      if (!body.committed) {
        setPreview(body.preview);
        throw new Error("Fix the errors below before importing.");
      }
      setSummary(body.summary);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  const hasErrors = preview?.some((r) => r.errors.length > 0) ?? false;

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/api/admin/products/import/template"
        className="text-sm underline underline-offset-4"
      >
        Download CSV template
      </Link>

      <input
        type="file"
        accept=".csv,text/csv"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        className="text-sm"
      />
      {fileName && (
        <p className="text-sm text-[var(--color-ink-text)]/60">Selected: {fileName}</p>
      )}

      {csv && !preview && (
        <Button onClick={runDryRun} disabled={submitting} className="self-start">
          {submitting ? "Checking..." : "Preview import"}
        </Button>
      )}

      {preview && (
        <div className="overflow-x-auto rounded-[var(--radius-brand)] bg-white shadow-[var(--shadow-brand)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--color-cocoa-dark)]/10 text-left text-xs uppercase text-[var(--color-ink-text)]/70">
                <th className="p-2">Row</th>
                <th className="p-2">SKU</th>
                <th className="p-2">Action</th>
                <th className="p-2">Errors</th>
              </tr>
            </thead>
            <tbody>
              {preview.map((r) => (
                <tr key={r.row} className="border-b border-[var(--color-cocoa-dark)]/5">
                  <td className="p-2">{r.row}</td>
                  <td className="p-2">{r.sku}</td>
                  <td className="p-2">{r.action}</td>
                  <td className="p-2 text-[var(--color-error)]">{r.errors.join("; ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {preview && (
        <Button
          onClick={commitImport}
          disabled={submitting || hasErrors}
          className="self-start"
        >
          {submitting ? "Importing..." : "Commit import"}
        </Button>
      )}

      {summary && (
        <p className="text-sm text-[var(--color-success)]">
          Imported: {summary.productsCreated} products created, {summary.productsUpdated}{" "}
          updated, {summary.variantsCreated} variants created, {summary.variantsUpdated}{" "}
          updated.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-[var(--color-error)]">
          {error}
        </p>
      )}
    </div>
  );
}
