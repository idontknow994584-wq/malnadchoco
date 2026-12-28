import { NextResponse } from "next/server";

/** Build Spec Section 10 error envelope: { error: { code, message, fields } }. */
export function apiError(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
) {
  return NextResponse.json({ error: { code, message, fields } }, { status });
}
