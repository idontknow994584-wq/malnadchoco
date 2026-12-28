import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import {
  CONTENT_PAGE_SLUGS,
  upsertContentPage,
  type ContentPageSlug,
} from "@/services/admin/content.service";

const updateSchema = z.object({
  title: z.string().min(1).max(200),
  bodyMarkdown: z.string().max(50_000),
});

function isContentPageSlug(slug: string): slug is ContentPageSlug {
  return (CONTENT_PAGE_SLUGS as readonly string[]).includes(slug);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  let session;
  try {
    session = await requireCapability("content.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const { slug } = await params;
  if (!isContentPageSlug(slug)) {
    return apiError(404, "NOT_FOUND", "Unknown content page.");
  }

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid content page.");
  }

  const page = await upsertContentPage(slug, parsed.data.title, parsed.data.bodyMarkdown);
  await writeAuditLog({
    adminId: session.adminId,
    action: "contentPage.update",
    entityType: "ContentPage",
    entityId: slug,
    metadata: { title: parsed.data.title },
  });
  return NextResponse.json({ page });
}
