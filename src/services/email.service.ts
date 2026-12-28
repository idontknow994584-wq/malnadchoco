import type { ReactElement } from "react";
import { render } from "@react-email/render";
import { db } from "@/lib/db";
import { env, isDevelopment } from "@/lib/env";
import { resend } from "@/lib/email/resend-client";

/**
 * Build Spec Section 16.1: send only after the DB commit, retry up to 3
 * times with backoff, then mark FAILED in EmailLog (with a Resend button
 * in admin). In development, log to the console instead of sending.
 * Templates listed as always-on (ORDER_CONFIRMED, OWNER_NEW_ORDER,
 * PAYMENT_ISSUE) are enforced by callers never checking a toggle for them.
 */
export type EmailTemplate =
  | "ORDER_CONFIRMED"
  | "OWNER_NEW_ORDER"
  | "ORDER_PREPARING"
  | "ORDER_READY"
  | "ORDER_CANCELLED"
  | "REFUND_INITIATED"
  | "REFUND_PROCESSED"
  | "LATE_PAYMENT_REFUNDED"
  | "PAYMENT_ISSUE"
  | "LOW_STOCK"
  | "CONTACT_FORM";

export interface SendEmailParams {
  template: EmailTemplate;
  to: string;
  subject: string;
  react: ReactElement;
  orderId?: string;
}

const MAX_ATTEMPTS = 3;
const BACKOFF_MS = [500, 2000, 5000];

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendEmail(params: SendEmailParams): Promise<void> {
  const html = await render(params.react);
  const text = await render(params.react, { plainText: true });

  if (isDevelopment) {
    console.log(`[email:${params.template}] to=${params.to} subject="${params.subject}"`);
    console.log(text);
    await db.emailLog.create({
      data: {
        orderId: params.orderId,
        toEmail: params.to,
        template: params.template,
        status: "SENT",
        providerMessageId: "dev-console-log",
      },
    });
    return;
  }

  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const result = await resend.emails.send({
        from: env.EMAIL_FROM,
        to: params.to,
        subject: params.subject,
        html,
        text,
      });
      if (result.error) throw new Error(result.error.message);

      await db.emailLog.create({
        data: {
          orderId: params.orderId,
          toEmail: params.to,
          template: params.template,
          status: "SENT",
          providerMessageId: result.data?.id,
        },
      });
      return;
    } catch (error) {
      lastError = error;
      if (attempt < MAX_ATTEMPTS) {
        await sleep(BACKOFF_MS[attempt - 1]);
      }
    }
  }

  await db.emailLog.create({
    data: {
      orderId: params.orderId,
      toEmail: params.to,
      template: params.template,
      status: "FAILED",
      error: lastError instanceof Error ? lastError.message : "Unknown error",
    },
  });
}
