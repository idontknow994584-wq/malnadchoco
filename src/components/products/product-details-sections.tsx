import type { ReactNode } from "react";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-[var(--color-cocoa-dark)]/10 py-4">
      <h2 className="mb-2 font-semibold text-[var(--color-ink-text)]">{title}</h2>
      <div className="text-sm text-[var(--color-ink-text)]/75">{children}</div>
    </div>
  );
}

export function ProductDetailSections({
  description,
  ingredients,
  allergens,
  storageInstructions,
  shelfLifeDays,
  nutritionInfo,
  allergenNotice,
}: {
  description: string | null;
  ingredients: string | null;
  allergens: string | null;
  storageInstructions: string | null;
  shelfLifeDays: number | null;
  nutritionInfo: string | null;
  allergenNotice: string;
}) {
  return (
    <div>
      {description && <Section title="Description">{description}</Section>}
      {ingredients && <Section title="Ingredients">{ingredients}</Section>}
      {(allergens || allergenNotice) && (
        <Section title="Allergens">
          {allergens && <p>{allergens}</p>}
          <p className="mt-1 italic">{allergenNotice}</p>
        </Section>
      )}
      {(storageInstructions || shelfLifeDays) && (
        <Section title="Storage and shelf life">
          {storageInstructions && <p>{storageInstructions}</p>}
          {shelfLifeDays && (
            <p className="mt-1">Best consumed within {shelfLifeDays} days.</p>
          )}
        </Section>
      )}
      {nutritionInfo && <Section title="Nutrition">{nutritionInfo}</Section>}
    </div>
  );
}
