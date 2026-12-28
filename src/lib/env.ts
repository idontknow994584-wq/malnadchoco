import { z } from "zod";

/**
 * Every env var the app needs, validated once at startup. Fails fast with a
 * clear error if anything required is missing (Build Spec Section 6).
 * Only NEXT_PUBLIC_* values are safe to reach the browser.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().min(1, "DIRECT_URL is required"),

  NEXT_PUBLIC_APP_URL: z.string().url(),

  AUTH_SECRET: z.string().min(16),
  TOTP_ENCRYPTION_KEY: z.string().min(16),
  PICKUP_TOKEN_PEPPER: z.string().min(16),

  RAZORPAY_KEY_ID: z.string().min(1),
  NEXT_PUBLIC_RAZORPAY_KEY_ID: z.string().min(1),
  RAZORPAY_KEY_SECRET: z.string().min(1),
  RAZORPAY_WEBHOOK_SECRET: z.string().min(1),

  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),

  RESEND_API_KEY: z.string().min(1),
  EMAIL_FROM: z.string().email(),
  OWNER_NOTIFY_EMAIL: z.string().email(),

  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),

  CRON_SECRET: z.string().min(16),

  SENTRY_DSN: z.string().optional(),
  NEXT_PUBLIC_GA_ID: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid or missing environment variables:\n${issues}\n\nCopy .env.example to .env and fill in real values.`,
    );
  }
  return parsed.data;
}

// Upstash rate limiting falls back to in-memory in development only
// (Section 4 — "in-memory fallback in development only"). Everything else
// is required unconditionally.
export const env = loadEnv();

export const isDevelopment = env.NODE_ENV === "development";
export const isProduction = env.NODE_ENV === "production";
