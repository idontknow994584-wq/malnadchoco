import { v2 as cloudinary } from "cloudinary";
import { env, isProduction } from "@/lib/env";

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

/** One folder per environment (Build Spec Section 17). */
export const CLOUDINARY_FOLDER = isProduction ? "prod" : "dev";

export { cloudinary };
