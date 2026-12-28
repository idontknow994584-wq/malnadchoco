import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listLocationsWithDetails } from "@/services/admin/pickup-settings.service";
import { PickupSettingsManager } from "@/components/admin/pickup-settings-manager";

export const metadata: Metadata = { title: "Pickup settings" };

export default async function AdminPickupSettingsPage() {
  try {
    await requireCapability("pickup.manageSettings");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  const locations = await listLocationsWithDetails();

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold text-[var(--color-cocoa-dark)]">
        Pickup settings
      </h1>
      <PickupSettingsManager
        locations={locations.map((l) => ({
          ...l,
          blackouts: l.blackouts.map((b) => ({
            ...b,
            date: b.date.toISOString().slice(0, 10),
          })),
        }))}
      />
    </div>
  );
}
