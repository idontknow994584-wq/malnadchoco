import { apiError } from "@/lib/api-error";
import { env } from "@/lib/env";
import { getOrderByAccessToken } from "@/services/order.service";
import { getPublicSettings } from "@/services/content.service";

function toIcsLocalDateTime(dateYmd: string, hhmm: string): string {
  return `${dateYmd.replace(/-/g, "")}T${hhmm.replace(":", "")}00`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;")
    .replace(/\n/g, "\\n");
}

/** Build Spec Section 11 (order tracking enhancements): an "add to calendar" .ics download for the pickup slot. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const [order, settings] = await Promise.all([
    getOrderByAccessToken(token),
    getPublicSettings(),
  ]);
  if (!order) {
    return apiError(404, "NOT_FOUND", "Order not found.");
  }

  const dateYmd = order.pickupDateSnapshot.toISOString().slice(0, 10);
  const dtStart = toIcsLocalDateTime(dateYmd, order.pickupStartSnapshot);
  const dtEnd = toIcsLocalDateTime(dateYmd, order.pickupEndSnapshot);
  const dtStamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//" + escapeIcsText(settings.brandName) + "//Order Pickup//EN",
    "BEGIN:VEVENT",
    `UID:order-${order.id}@${new URL(env.NEXT_PUBLIC_APP_URL).hostname}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;TZID=Asia/Kolkata:${dtStart}`,
    `DTEND;TZID=Asia/Kolkata:${dtEnd}`,
    `SUMMARY:${escapeIcsText(`Pickup: ${settings.brandName} order ${order.orderNumber}`)}`,
    `LOCATION:${escapeIcsText(`${order.pickupLocation.name}, ${order.pickupLocation.address}`)}`,
    `DESCRIPTION:${escapeIcsText(`Pickup your order ${order.orderNumber} from ${settings.brandName}.`)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="pickup-${order.orderNumber}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
