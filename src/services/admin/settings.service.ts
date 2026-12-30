import { db } from "@/lib/db";

/**
 * Build Spec Section 11.2 / 13: every owner-editable business setting,
 * read and written as `Setting` rows keyed the same way
 * `src/services/content.service.ts`'s `getPublicSettings()` reads them,
 * so a write here is visible to the storefront on the very next request.
 */
export interface AdminSettingsInput {
  brandName?: string;
  logoUrl?: string | null;
  tagline?: string | null;
  address?: string | null;
  phone?: string | null;
  whatsappNumber?: string | null;
  email?: string | null;
  instagramUrl?: string | null;
  facebookUrl?: string | null;
  fssaiNumber?: string | null;
  gstin?: string | null;
  gstEnabled?: boolean;
  allergenNotice?: string;
  minimumOrderPaise?: number;
  maxQuantityPerLine?: number;
  maintenanceMode?: boolean;
  pickupLeadTimeHours?: number;
  pickupBookingWindowDays?: number;
  reservationMinutes?: number;
  emailToggles?: Record<string, boolean>;
}

const KEY_MAP: Record<keyof AdminSettingsInput, string> = {
  brandName: "brand_name",
  logoUrl: "logo_url",
  tagline: "tagline",
  address: "address",
  phone: "phone",
  whatsappNumber: "whatsapp_number",
  email: "business_email",
  instagramUrl: "instagram_url",
  facebookUrl: "facebook_url",
  fssaiNumber: "fssai_number",
  gstin: "gstin",
  gstEnabled: "gst_enabled",
  allergenNotice: "allergen_notice",
  minimumOrderPaise: "minimum_order_paise",
  maxQuantityPerLine: "max_quantity_per_line",
  maintenanceMode: "maintenance_mode",
  pickupLeadTimeHours: "pickup_lead_time_hours",
  pickupBookingWindowDays: "pickup_booking_window_days",
  reservationMinutes: "reservation_minutes",
  emailToggles: "email_toggles",
};

/** Writes only the fields present in `input` — a partial update, not a full replace. */
export async function updateSettings(input: AdminSettingsInput): Promise<void> {
  const entries = Object.entries(input) as [keyof AdminSettingsInput, unknown][];
  await db.$transaction(
    entries.map(([field, value]) =>
      db.setting.upsert({
        where: { key: KEY_MAP[field] },
        update: { valueJson: value as never },
        create: { key: KEY_MAP[field], valueJson: value as never },
      }),
    ),
  );
}
