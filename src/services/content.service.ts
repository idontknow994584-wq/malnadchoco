import { io } from "next/cache";
import { db } from "@/lib/db";

/**
 * Reads for Setting, ContentPage and Banner — the owner-editable content
 * that the storefront layout and homepage need (Build Spec Sections 3.1,
 * 11.2, 12). No hardcoded brand data lives here: a missing setting falls
 * back to the documented [DEFAULT]/placeholder value, same as
 * `docs/OPEN_INPUTS.md` describes, never to fabricated business facts.
 */

export interface PublicSettings {
  brandName: string;
  logoUrl: string | null;
  tagline: string | null;
  address: string | null;
  phone: string | null;
  whatsappNumber: string | null;
  email: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  fssaiNumber: string | null;
  gstin: string | null;
  gstEnabled: boolean;
  allergenNotice: string;
  minimumOrderPaise: number;
  maxQuantityPerLine: number;
  maintenanceMode: boolean;
  pickupLeadTimeHours: number;
  pickupBookingWindowDays: number;
  reservationMinutes: number;
  emailToggles: Record<string, boolean>;
}

const DEFAULT_SETTINGS: PublicSettings = {
  brandName: "Choco Brand",
  logoUrl: null,
  tagline: null,
  address: null,
  phone: null,
  whatsappNumber: null,
  email: null,
  instagramUrl: null,
  facebookUrl: null,
  fssaiNumber: null,
  gstin: null,
  gstEnabled: false,
  allergenNotice: "Please contact us for detailed allergen information.",
  minimumOrderPaise: 0,
  maxQuantityPerLine: 20,
  maintenanceMode: false,
  pickupLeadTimeHours: 24,
  pickupBookingWindowDays: 14,
  reservationMinutes: 15,
  emailToggles: {
    ORDER_PREPARING: false,
    ORDER_READY: true,
    ORDER_CANCELLED: true,
    REFUND_INITIATED: true,
    REFUND_PROCESSED: true,
    LATE_PAYMENT_REFUNDED: true,
    LOW_STOCK: true,
    CONTACT_FORM: true,
  },
};

/** Reads every Setting row the storefront needs in one query, with safe fallbacks. */
export async function getPublicSettings(): Promise<PublicSettings> {
  const rows = await db.setting.findMany({
    where: {
      key: {
        in: [
          "brand_name",
          "logo_url",
          "tagline",
          "address",
          "phone",
          "whatsapp_number",
          "business_email",
          "instagram_url",
          "facebook_url",
          "fssai_number",
          "gstin",
          "gst_enabled",
          "allergen_notice",
          "minimum_order_paise",
          "max_quantity_per_line",
          "maintenance_mode",
          "pickup_lead_time_hours",
          "pickup_booking_window_days",
          "reservation_minutes",
          "email_toggles",
        ],
      },
    },
  });

  const map = new Map(rows.map((row) => [row.key, row.valueJson]));
  const get = <T>(key: string, fallback: T): T =>
    map.has(key) ? (map.get(key) as T) : fallback;

  return {
    brandName: get("brand_name", DEFAULT_SETTINGS.brandName),
    logoUrl: get("logo_url", DEFAULT_SETTINGS.logoUrl),
    tagline: get("tagline", DEFAULT_SETTINGS.tagline),
    address: get("address", DEFAULT_SETTINGS.address),
    phone: get("phone", DEFAULT_SETTINGS.phone),
    whatsappNumber: get("whatsapp_number", DEFAULT_SETTINGS.whatsappNumber),
    email: get("business_email", DEFAULT_SETTINGS.email),
    instagramUrl: get("instagram_url", DEFAULT_SETTINGS.instagramUrl),
    facebookUrl: get("facebook_url", DEFAULT_SETTINGS.facebookUrl),
    fssaiNumber: get("fssai_number", DEFAULT_SETTINGS.fssaiNumber),
    gstin: get("gstin", DEFAULT_SETTINGS.gstin),
    gstEnabled: get("gst_enabled", DEFAULT_SETTINGS.gstEnabled),
    allergenNotice: get("allergen_notice", DEFAULT_SETTINGS.allergenNotice),
    minimumOrderPaise: get("minimum_order_paise", DEFAULT_SETTINGS.minimumOrderPaise),
    maxQuantityPerLine: get("max_quantity_per_line", DEFAULT_SETTINGS.maxQuantityPerLine),
    maintenanceMode: get("maintenance_mode", DEFAULT_SETTINGS.maintenanceMode),
    pickupLeadTimeHours: get(
      "pickup_lead_time_hours",
      DEFAULT_SETTINGS.pickupLeadTimeHours,
    ),
    pickupBookingWindowDays: get(
      "pickup_booking_window_days",
      DEFAULT_SETTINGS.pickupBookingWindowDays,
    ),
    reservationMinutes: get("reservation_minutes", DEFAULT_SETTINGS.reservationMinutes),
    emailToggles: {
      ...DEFAULT_SETTINGS.emailToggles,
      ...get("email_toggles", {}),
    },
  };
}

export interface Testimonial {
  author: string;
  quote: string;
}

export interface InstagramTile {
  imageUrl: string;
  linkUrl: string;
}

/** Owner-editable lists stored as JSON settings (Section 11.2 items 9-10). */
export async function getTestimonials(): Promise<Testimonial[]> {
  const row = await db.setting.findUnique({ where: { key: "testimonials" } });
  return (row?.valueJson as Testimonial[] | undefined) ?? [];
}

export async function getInstagramTiles(): Promise<InstagramTile[]> {
  const row = await db.setting.findUnique({ where: { key: "instagram_tiles" } });
  return (row?.valueJson as InstagramTile[] | undefined) ?? [];
}

export async function getContentPage(slug: string) {
  return db.contentPage.findUnique({ where: { slug } });
}

/** The single pickup location (Section 2 default: one location). */
export async function getPrimaryPickupLocation() {
  return db.pickupLocation.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function getPickupSchedule(locationId: string) {
  return db.pickupSchedule.findMany({
    where: { locationId, isActive: true },
    orderBy: { weekday: "asc" },
  });
}

export async function getActiveBanners(placement?: "HERO" | "ANNOUNCEMENT" | "PROMO") {
  // Build Spec Section 10: banner/content responses are never cached, so
  // this always runs at request time. With Cache Components enabled,
  // `new Date()` must be preceded by `io()` to opt out of static
  // prerendering (see docs/ADDENDA.md's Cache Components note).
  await io();
  const now = new Date();
  return db.banner.findMany({
    where: {
      isActive: true,
      ...(placement ? { placement } : {}),
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: { sortOrder: "asc" },
  });
}
