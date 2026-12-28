"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { paiseToRupees, rupeesToPaise } from "@/lib/money";
import type { Category, Prisma } from "@prisma/client";

type ProductWithRelations = Prisma.ProductGetPayload<{
  include: { variants: true; images: true; category: true };
}>;

interface VariantForm {
  id?: string;
  name: string;
  sku: string;
  weightGrams: string;
  flavour: string;
  priceRupees: string;
  mrpRupees: string;
  stockQuantity: string;
  trackInventory: boolean;
  lowStockThreshold: string;
  isActive: boolean;
}

interface ImageForm {
  url: string;
  publicId: string;
  altText: string;
}

// Not a quoted spec number — Cloudinary itself enforces limits on its
// account plan, but rejecting an oversized file before upload gives a
// faster, clearer error than waiting on the network round trip.
const MAX_UPLOAD_BYTES = 5 * 1_048_576;

function emptyVariant(sortOrder: number): VariantForm {
  return {
    name: "",
    sku: "",
    weightGrams: "",
    flavour: "",
    priceRupees: "",
    mrpRupees: "",
    stockQuantity: "0",
    trackInventory: true,
    lowStockThreshold: "5",
    isActive: true,
  };
  void sortOrder;
}

export function ProductForm({
  categories,
  product,
}: {
  categories: Category[];
  product?: ProductWithRelations;
}) {
  const router = useRouter();
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [categoryId, setCategoryId] = useState(
    product?.categoryId ?? categories[0]?.id ?? "",
  );
  const [shortDescription, setShortDescription] = useState(
    product?.shortDescription ?? "",
  );
  const [description, setDescription] = useState(product?.description ?? "");
  const [ingredients, setIngredients] = useState(product?.ingredients ?? "");
  const [allergens, setAllergens] = useState(product?.allergens ?? "");
  const [storageInstructions, setStorageInstructions] = useState(
    product?.storageInstructions ?? "",
  );
  const [shelfLifeDays, setShelfLifeDays] = useState(
    product?.shelfLifeDays?.toString() ?? "",
  );
  const [nutritionInfo, setNutritionInfo] = useState(product?.nutritionInfo ?? "");
  const [dietaryMark, setDietaryMark] = useState<"VEG" | "NON_VEG">(
    product?.dietaryMark ?? "VEG",
  );
  const [gstPercent, setGstPercent] = useState(
    product ? (product.gstRateBps / 100).toString() : "0",
  );
  const [hsnCode, setHsnCode] = useState(product?.hsnCode ?? "");
  const [isFeatured, setIsFeatured] = useState(product?.isFeatured ?? false);
  const [isBestSeller, setIsBestSeller] = useState(product?.isBestSeller ?? false);
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [seoTitle, setSeoTitle] = useState(product?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(product?.seoDescription ?? "");

  const [variants, setVariants] = useState<VariantForm[]>(
    product && product.variants.length > 0
      ? product.variants.map((v) => ({
          id: v.id,
          name: v.name,
          sku: v.sku,
          weightGrams: v.weightGrams?.toString() ?? "",
          flavour: v.flavour ?? "",
          priceRupees: paiseToRupees(v.pricePaise).toString(),
          mrpRupees: v.mrpPaise != null ? paiseToRupees(v.mrpPaise).toString() : "",
          stockQuantity: v.stockQuantity.toString(),
          trackInventory: v.trackInventory,
          lowStockThreshold: v.lowStockThreshold.toString(),
          isActive: v.isActive,
        }))
      : [emptyVariant(0)],
  );

  const [images, setImages] = useState<ImageForm[]>(
    product?.images.map((img) => ({
      url: img.url,
      publicId: img.publicId,
      altText: img.altText,
    })) ?? [],
  );
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageAlt, setNewImageAlt] = useState("");
  const [uploading, setUploading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateVariant(index: number, patch: Partial<VariantForm>) {
    setVariants((prev) => prev.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  }

  function removeVariant(index: number) {
    setVariants((prev) => prev.filter((_, i) => i !== index));
  }

  function addVariant() {
    setVariants((prev) => [...prev, emptyVariant(prev.length)]);
  }

  function addImageByUrl() {
    if (!newImageUrl.trim() || !newImageAlt.trim()) return;
    setImages((prev) => [
      ...prev,
      {
        url: newImageUrl.trim(),
        publicId: `manual/${Date.now()}`,
        altText: newImageAlt.trim(),
      },
    ]);
    setNewImageUrl("");
    setNewImageAlt("");
  }

  async function uploadImage(file: File) {
    if (file.size > MAX_UPLOAD_BYTES) {
      setError(
        `That image is ${(file.size / 1_048_576).toFixed(1)}MB — please use one under ${MAX_UPLOAD_BYTES / 1_048_576}MB.`,
      );
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const signResponse = await fetch("/api/admin/uploads/sign", { method: "POST" });
      if (!signResponse.ok) throw new Error("Couldn't get an upload signature.");
      const sign = await signResponse.json();

      const formData = new FormData();
      formData.append("file", file);
      formData.append("api_key", sign.apiKey);
      formData.append("timestamp", String(sign.timestamp));
      formData.append("signature", sign.signature);
      formData.append("folder", sign.folder);

      const uploadResponse = await fetch(
        `https://api.cloudinary.com/v1_1/${sign.cloudName}/image/upload`,
        { method: "POST", body: formData },
      );
      const uploaded = await uploadResponse.json();
      if (!uploadResponse.ok)
        throw new Error(uploaded?.error?.message ?? "Upload failed.");

      setImages((prev) => [
        ...prev,
        {
          url: uploaded.secure_url,
          publicId: uploaded.public_id,
          altText: name || "Product image",
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function removeImage(index: number) {
    setImages((prev) => prev.filter((_, i) => i !== index));
  }

  function moveImage(index: number, direction: -1 | 1) {
    setImages((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        categoryId,
        name,
        slug: slug || undefined,
        shortDescription: shortDescription || undefined,
        description: description || undefined,
        ingredients: ingredients || undefined,
        allergens: allergens || undefined,
        storageInstructions: storageInstructions || undefined,
        shelfLifeDays: shelfLifeDays ? Number(shelfLifeDays) : undefined,
        nutritionInfo: nutritionInfo || undefined,
        dietaryMark,
        gstRateBps: Math.round(Number(gstPercent) * 100),
        hsnCode: hsnCode || undefined,
        isFeatured,
        isBestSeller,
        isActive,
        seoTitle: seoTitle || undefined,
        seoDescription: seoDescription || undefined,
        variants: variants.map((v, i) => ({
          id: v.id,
          name: v.name,
          sku: v.sku,
          weightGrams: v.weightGrams ? Number(v.weightGrams) : undefined,
          flavour: v.flavour || undefined,
          pricePaise: rupeesToPaise(Number(v.priceRupees || 0)),
          mrpPaise: v.mrpRupees ? rupeesToPaise(Number(v.mrpRupees)) : undefined,
          stockQuantity: Number(v.stockQuantity || 0),
          trackInventory: v.trackInventory,
          lowStockThreshold: Number(v.lowStockThreshold || 0),
          isActive: v.isActive,
          sortOrder: i,
        })),
      };

      const url = product ? `/api/admin/products/${product.id}` : "/api/admin/products";
      const method = product ? "PATCH" : "POST";
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Couldn't save product.");

      const productId = product?.id ?? body.product.id;
      await fetch(`/api/admin/products/${productId}/images`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: images.map((img, i) => ({ ...img, sortOrder: i })),
        }),
      });

      router.push("/admin/products");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm";
  const labelClass = "mb-1 block text-sm font-medium text-[var(--color-ink-text)]";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      <section className="grid gap-4 rounded-[var(--radius-brand)] bg-white p-4 shadow-[var(--shadow-brand)] sm:grid-cols-2">
        <div>
          <label className={labelClass}>Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Slug (leave blank to auto-generate)</label>
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            required
            className={inputClass}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Dietary mark</label>
          <select
            value={dietaryMark}
            onChange={(e) => setDietaryMark(e.target.value as "VEG" | "NON_VEG")}
            className={inputClass}
          >
            <option value="VEG">Veg</option>
            <option value="NON_VEG">Non-veg</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>Short description</label>
          <input
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Ingredients</label>
          <textarea
            value={ingredients}
            onChange={(e) => setIngredients(e.target.value)}
            rows={2}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Allergens</label>
          <textarea
            value={allergens}
            onChange={(e) => setAllergens(e.target.value)}
            rows={2}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Storage instructions</label>
          <input
            value={storageInstructions}
            onChange={(e) => setStorageInstructions(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Shelf life (days)</label>
          <input
            type="number"
            value={shelfLifeDays}
            onChange={(e) => setShelfLifeDays(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>Nutrition info (optional)</label>
          <textarea
            value={nutritionInfo}
            onChange={(e) => setNutritionInfo(e.target.value)}
            rows={2}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>GST rate (%)</label>
          <input
            type="number"
            step="0.01"
            value={gstPercent}
            onChange={(e) => setGstPercent(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>HSN code</label>
          <input
            value={hsnCode}
            onChange={(e) => setHsnCode(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="flex flex-wrap gap-4 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
            />
            Featured
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isBestSeller}
              onChange={(e) => setIsBestSeller(e.target.checked)}
            />
            Best seller
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Active (visible on the storefront)
          </label>
        </div>
        <div>
          <label className={labelClass}>SEO title</label>
          <input
            value={seoTitle}
            onChange={(e) => setSeoTitle(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>SEO description</label>
          <input
            value={seoDescription}
            onChange={(e) => setSeoDescription(e.target.value)}
            className={inputClass}
          />
        </div>
      </section>

      <section className="rounded-[var(--radius-brand)] bg-white p-4 shadow-[var(--shadow-brand)]">
        <h2 className="mb-3 font-semibold text-[var(--color-ink-text)]">Variants</h2>
        <div className="flex flex-col gap-3">
          {variants.map((variant, index) => (
            <div
              key={variant.id ?? index}
              className="grid grid-cols-2 gap-2 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/10 p-3 sm:grid-cols-4"
            >
              <input
                placeholder="Name (e.g. 250g box)"
                value={variant.name}
                onChange={(e) => updateVariant(index, { name: e.target.value })}
                required
                className={inputClass}
              />
              <input
                placeholder="SKU"
                value={variant.sku}
                onChange={(e) => updateVariant(index, { sku: e.target.value })}
                required
                className={inputClass}
              />
              <input
                placeholder="Weight (g)"
                type="number"
                value={variant.weightGrams}
                onChange={(e) => updateVariant(index, { weightGrams: e.target.value })}
                className={inputClass}
              />
              <input
                placeholder="Flavour"
                value={variant.flavour}
                onChange={(e) => updateVariant(index, { flavour: e.target.value })}
                className={inputClass}
              />
              <input
                placeholder="Price (Rs.)"
                type="number"
                step="0.01"
                value={variant.priceRupees}
                onChange={(e) => updateVariant(index, { priceRupees: e.target.value })}
                required
                className={inputClass}
              />
              <input
                placeholder="MRP (Rs., optional)"
                type="number"
                step="0.01"
                value={variant.mrpRupees}
                onChange={(e) => updateVariant(index, { mrpRupees: e.target.value })}
                className={inputClass}
              />
              <input
                placeholder="Stock"
                type="number"
                value={variant.stockQuantity}
                onChange={(e) => updateVariant(index, { stockQuantity: e.target.value })}
                disabled={Boolean(variant.id)}
                title={variant.id ? "Adjust stock from the Inventory page" : undefined}
                className={`${inputClass} disabled:opacity-50`}
              />
              <input
                placeholder="Low stock threshold"
                type="number"
                value={variant.lowStockThreshold}
                onChange={(e) =>
                  updateVariant(index, { lowStockThreshold: e.target.value })
                }
                className={inputClass}
              />
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={variant.trackInventory}
                  onChange={(e) =>
                    updateVariant(index, { trackInventory: e.target.checked })
                  }
                />
                Track inventory
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={variant.isActive}
                  onChange={(e) => updateVariant(index, { isActive: e.target.checked })}
                />
                Active
              </label>
              <button
                type="button"
                onClick={() => removeVariant(index)}
                className="text-xs text-[var(--color-error)] underline underline-offset-4"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addVariant}
          className="mt-3 text-sm underline underline-offset-4"
        >
          + Add variant
        </button>
      </section>

      <section className="rounded-[var(--radius-brand)] bg-white p-4 shadow-[var(--shadow-brand)]">
        <h2 className="mb-3 font-semibold text-[var(--color-ink-text)]">
          Images (up to 8, alt text required)
        </h2>
        <div className="flex flex-wrap gap-3">
          {images.map((image, index) => (
            <div key={image.publicId} className="flex w-32 flex-col gap-1 text-xs">
              {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary admin-pasted/Cloudinary URLs */}
              <img
                src={image.url}
                alt={image.altText}
                className="h-32 w-32 rounded-[var(--radius-brand)] object-cover"
              />
              <div className="flex justify-between">
                <button type="button" onClick={() => moveImage(index, -1)}>
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="text-[var(--color-error)]"
                >
                  Remove
                </button>
                <button type="button" onClick={() => moveImage(index, 1)}>
                  →
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className={labelClass}>Upload from device</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading || images.length >= 8}
              onChange={(e) => e.target.files?.[0] && uploadImage(e.target.files[0])}
              className="text-sm"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            placeholder="Or paste an image URL"
            value={newImageUrl}
            onChange={(e) => setNewImageUrl(e.target.value)}
            className={inputClass}
          />
          <input
            placeholder="Alt text"
            value={newImageAlt}
            onChange={(e) => setNewImageAlt(e.target.value)}
            className={inputClass}
          />
          <button
            type="button"
            onClick={addImageByUrl}
            disabled={images.length >= 8}
            className="whitespace-nowrap rounded-[var(--radius-brand)] bg-[var(--color-cocoa-dark)] px-3 py-2 text-sm text-white"
          >
            Add
          </button>
        </div>
      </section>

      {error && (
        <p role="alert" className="text-sm text-[var(--color-error)]">
          {error}
        </p>
      )}

      <Button type="submit" disabled={submitting} size="lg" className="self-start">
        {submitting ? "Saving..." : product ? "Save changes" : "Create product"}
      </Button>
    </form>
  );
}
