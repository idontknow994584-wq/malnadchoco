import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { getPublicSettings } from "@/services/content.service";
import { SettingsManager } from "@/components/admin/settings-manager";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  try {
    await requireCapability("settings.manage");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }
  const settings = await getPublicSettings();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold text-[var(--color-cocoa-dark)]">
        Settings
      </h1>
      <SettingsManager settings={settings} />
    </div>
  );
}
