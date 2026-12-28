"use client";

import Image from "next/image";
import { useState } from "react";

export function ImageGallery({
  images,
  productName,
}: {
  images: { url: string; altText: string }[];
  productName: string;
}) {
  const [active, setActive] = useState(0);

  if (images.length === 0) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-[var(--radius-brand)] bg-[var(--color-cream-bg)] text-sm text-[var(--color-ink-text)]/70">
        No image available
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square overflow-hidden rounded-[var(--radius-brand)] bg-[var(--color-cream-bg)]">
        <Image
          src={images[active].url}
          alt={images[active].altText || productName}
          fill
          priority
          sizes="(min-width: 1024px) 45vw, 90vw"
          className="object-cover"
        />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {images.map((image, index) => (
            <button
              key={image.url}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`View image ${index + 1} of ${images.length}`}
              aria-current={index === active}
              className={`relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-[var(--radius-brand)] border-2 ${
                index === active
                  ? "border-[var(--color-cocoa-dark)]"
                  : "border-transparent"
              }`}
            >
              <Image src={image.url} alt="" fill className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
