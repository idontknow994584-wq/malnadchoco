import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { sendEmail } from "@/services/email.service";
import { getPublicSettings } from "@/services/content.service";
import { getAccessTokenForOrder } from "@/services/order.service";
import { OrderConfirmedEmail } from "@/lib/email/templates/order-confirmed";
import { OwnerNewOrderEmail } from "@/lib/email/templates/owner-new-order";
import { OrderStatusEmail } from "@/lib/email/templates/order-status";
import { RefundEmail } from "@/lib/email/templates/refund";
import { LatePaymentRefundedEmail } from "@/lib/email/templates/late-payment-refunded";
import { PaymentIssueEmail } from "@/lib/email/templates/payment-issue";
import { LowStockEmail } from "@/lib/email/templates/low-stock";
import { ContactFormEmail } from "@/lib/email/templates/contact-form";

async function getOrderForEmail(orderId: string) {
  return db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true, pickupLocation: true },
  });
}

/**
 * ORDER_CONFIRMED (customer) + OWNER_NEW_ORDER (owner) — both always on,
 * sent after confirmPayment() commits. Callable from either the browser
 * verify route or the webhook route — whichever actually confirms — since
 * the access token is re-derived from the order's stored nonce rather
 * than needing to be passed in (Section 14.4: a webhook-only confirmation
 * must still be able to email the customer a working tracking link).
 * Guarded against double-sending if both callers happen to race: skips
 * if an ORDER_CONFIRMED EmailLog row already exists for this order.
 */
export async function notifyOrderConfirmed(orderId: string): Promise<void> {
  const alreadySent = await db.emailLog.findFirst({
    where: { orderId, template: "ORDER_CONFIRMED", status: "SENT" },
  });
  if (alreadySent) return;
  await sendOrderConfirmedEmails(orderId);
}

/**
 * The actual send, with no double-send guard — for the admin "resend"
 * action (Section 16.1's "show it in the admin order page with a Resend
 * button"), which must be able to send again on purpose.
 */
export async function sendOrderConfirmedEmails(orderId: string): Promise<void> {
  const [order, settings, accessToken] = await Promise.all([
    getOrderForEmail(orderId),
    getPublicSettings(),
    getAccessTokenForOrder(orderId),
  ]);
  const trackingUrl = `${env.NEXT_PUBLIC_APP_URL}/orders/${accessToken}`;
  const items = order.items.map((i) => ({
    name: i.nameSnapshot,
    variant: i.variantSnapshot,
    quantity: i.quantity,
    lineTotalPaise: i.lineTotalPaise,
  }));

  await sendEmail({
    template: "ORDER_CONFIRMED",
    to: order.customerEmail,
    subject: `Order ${order.orderNumber} confirmed`,
    orderId,
    react: OrderConfirmedEmail({
      brandName: settings.brandName,
      orderNumber: order.orderNumber,
      trackingUrl,
      receiptUrl: `${trackingUrl}/receipt`,
      qrImageUrl: `${env.NEXT_PUBLIC_APP_URL}/api/orders/${accessToken}/qr.png`,
      pickupLocationName: order.pickupLocation.name,
      pickupAddress: order.pickupLocation.address,
      pickupDate: order.pickupDateSnapshot.toISOString().slice(0, 10),
      pickupStart: order.pickupStartSnapshot,
      pickupEnd: order.pickupEndSnapshot,
      items,
      totalPaise: order.totalPaise,
      ownerPhone: settings.phone,
    }),
  });

  await sendEmail({
    template: "OWNER_NEW_ORDER",
    to: env.OWNER_NOTIFY_EMAIL,
    subject: `New order ${order.orderNumber}`,
    orderId,
    react: OwnerNewOrderEmail({
      brandName: settings.brandName,
      orderNumber: order.orderNumber,
      customerPhone: order.customerPhone,
      pickupDate: order.pickupDateSnapshot.toISOString().slice(0, 10),
      pickupStart: order.pickupStartSnapshot,
      pickupEnd: order.pickupEndSnapshot,
      items,
      totalPaise: order.totalPaise,
      adminUrl: `${env.NEXT_PUBLIC_APP_URL}/admin/orders/${order.id}`,
    }),
  });
}

async function templateEnabled(template: string): Promise<boolean> {
  const settings = await getPublicSettings();
  return settings.emailToggles[template] ?? true;
}

export async function notifyOrderStatusChange(
  orderId: string,
  status: "PREPARING" | "READY_FOR_PICKUP" | "CANCELLED",
): Promise<void> {
  const templateMap = {
    PREPARING: "ORDER_PREPARING",
    READY_FOR_PICKUP: "ORDER_READY",
    CANCELLED: "ORDER_CANCELLED",
  } as const;
  const template = templateMap[status];
  if (!(await templateEnabled(template))) return;

  const [order, settings, accessToken] = await Promise.all([
    getOrderForEmail(orderId),
    getPublicSettings(),
    getAccessTokenForOrder(orderId),
  ]);
  const trackingUrl = `${env.NEXT_PUBLIC_APP_URL}/orders/${accessToken}`;

  const copy = {
    PREPARING: {
      heading: "Your order is being prepared",
      body: "We've started preparing your order.",
    },
    READY_FOR_PICKUP: {
      heading: "Your order is ready for pickup!",
      body: `Come collect it at ${order.pickupLocation.name} during your slot.`,
    },
    CANCELLED: {
      heading: "Your order was cancelled",
      body: "Please contact us if you have questions.",
    },
  }[status];

  await sendEmail({
    template,
    to: order.customerEmail,
    subject: `${copy.heading} — ${order.orderNumber}`,
    orderId,
    react: OrderStatusEmail({
      brandName: settings.brandName,
      orderNumber: order.orderNumber,
      trackingUrl,
      heading: copy.heading,
      body: copy.body,
    }),
  });
}

export async function notifyRefund(
  orderId: string,
  amountPaise: number,
  processed: boolean,
): Promise<void> {
  const template = processed ? "REFUND_PROCESSED" : "REFUND_INITIATED";
  if (!(await templateEnabled(template))) return;

  const [order, settings] = await Promise.all([
    getOrderForEmail(orderId),
    getPublicSettings(),
  ]);
  await sendEmail({
    template,
    to: order.customerEmail,
    subject: `Refund ${processed ? "processed" : "initiated"} — ${order.orderNumber}`,
    orderId,
    react: RefundEmail({
      brandName: settings.brandName,
      orderNumber: order.orderNumber,
      amountPaise,
      processed,
    }),
  });
}

/** Always sent to both customer and owner (Section 16.1), regardless of the toggle for this template. */
export async function notifyLatePaymentRefunded(orderId: string): Promise<void> {
  const [order, settings] = await Promise.all([
    getOrderForEmail(orderId),
    getPublicSettings(),
  ]);

  await sendEmail({
    template: "LATE_PAYMENT_REFUNDED",
    to: order.customerEmail,
    subject: `Order ${order.orderNumber}: payment arrived too late`,
    orderId,
    react: LatePaymentRefundedEmail({
      brandName: settings.brandName,
      orderNumber: order.orderNumber,
      isOwnerCopy: false,
    }),
  });
  await sendEmail({
    template: "LATE_PAYMENT_REFUNDED",
    to: env.OWNER_NOTIFY_EMAIL,
    subject: `Order ${order.orderNumber}: payment arrived too late`,
    orderId,
    react: LatePaymentRefundedEmail({
      brandName: settings.brandName,
      orderNumber: order.orderNumber,
      isOwnerCopy: true,
    }),
  });
}

/** Always on — not toggle-able (Section 16.1). */
export async function notifyPaymentIssue(orderId: string, reason: string): Promise<void> {
  const settings = await getPublicSettings();
  const order = await getOrderForEmail(orderId);
  await sendEmail({
    template: "PAYMENT_ISSUE",
    to: env.OWNER_NOTIFY_EMAIL,
    subject: `Payment issue: ${order.orderNumber}`,
    orderId,
    react: PaymentIssueEmail({
      brandName: settings.brandName,
      orderNumber: order.orderNumber,
      reason,
      adminUrl: `${env.NEXT_PUBLIC_APP_URL}/admin/orders/${order.id}`,
    }),
  });
}

export async function notifyLowStock(variantId: string): Promise<void> {
  if (!(await templateEnabled("LOW_STOCK"))) return;
  const [variant, settings] = await Promise.all([
    db.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      include: { product: true },
    }),
    getPublicSettings(),
  ]);
  await sendEmail({
    template: "LOW_STOCK",
    to: env.OWNER_NOTIFY_EMAIL,
    subject: `Low stock: ${variant.product.name}`,
    react: LowStockEmail({
      brandName: settings.brandName,
      productName: variant.product.name,
      variantName: variant.name,
      stockQuantity: variant.stockQuantity,
      threshold: variant.lowStockThreshold,
      adminUrl: `${env.NEXT_PUBLIC_APP_URL}/admin/inventory`,
    }),
  });
}

export async function notifyContactForm(
  name: string,
  email: string,
  message: string,
): Promise<void> {
  if (!(await templateEnabled("CONTACT_FORM"))) return;
  const settings = await getPublicSettings();
  await sendEmail({
    template: "CONTACT_FORM",
    to: env.OWNER_NOTIFY_EMAIL,
    subject: `Contact form message from ${name}`,
    react: ContactFormEmail({ brandName: settings.brandName, name, email, message }),
  });
}
