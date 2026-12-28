import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { cloudinary, CLOUDINARY_FOLDER } from "@/lib/cloudinary";
import { env } from "@/lib/env";

/**
 * Signed direct-to-Cloudinary uploads (Build Spec Section 17): the
 * browser never sees the API secret, only a signature for this one
 * upload. Only authenticated admins with product-management rights get
 * a signature.
 */
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  try {
    await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const timestamp = Math.round(Date.now() / 1000);
  const paramsToSign = { timestamp, folder: CLOUDINARY_FOLDER };
  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    env.CLOUDINARY_API_SECRET,
  );

  return NextResponse.json({
    timestamp,
    folder: CLOUDINARY_FOLDER,
    signature,
    apiKey: env.CLOUDINARY_API_KEY,
    cloudName: env.CLOUDINARY_CLOUD_NAME,
  });
}
