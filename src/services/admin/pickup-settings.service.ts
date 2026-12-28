import { db } from "@/lib/db";

export class PickupSettingsError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function listLocationsWithDetails() {
  return db.pickupLocation.findMany({
    include: {
      schedules: { orderBy: { weekday: "asc" } },
      blackouts: { orderBy: { date: "asc" } },
    },
    orderBy: { createdAt: "asc" },
  });
}

export interface LocationInput {
  name: string;
  address: string;
  phone?: string;
  mapUrl?: string;
}

export async function createLocation(input: LocationInput) {
  return db.pickupLocation.create({ data: input });
}

export async function updateLocation(
  id: string,
  input: Partial<LocationInput & { isActive: boolean }>,
) {
  return db.pickupLocation.update({ where: { id }, data: input });
}

export interface ScheduleInput {
  locationId: string;
  weekday: number;
  opensAt: string;
  closesAt: string;
  slotMinutes: number;
  capacityPerSlot: number;
}

const TIME_PATTERN = /^\d{2}:\d{2}$/;

export async function createSchedule(input: ScheduleInput) {
  if (input.weekday < 0 || input.weekday > 6) {
    throw new PickupSettingsError("INVALID_WEEKDAY", "Weekday must be 0–6.");
  }
  if (!TIME_PATTERN.test(input.opensAt) || !TIME_PATTERN.test(input.closesAt)) {
    throw new PickupSettingsError("INVALID_TIME", "Times must be in HH:MM format.");
  }
  if (input.opensAt >= input.closesAt) {
    throw new PickupSettingsError(
      "INVALID_RANGE",
      "Opening time must be before closing time.",
    );
  }
  return db.pickupSchedule.create({ data: input });
}

export async function updateSchedule(id: string, isActive: boolean) {
  return db.pickupSchedule.update({ where: { id }, data: { isActive } });
}

export async function deleteSchedule(id: string) {
  await db.pickupSchedule.delete({ where: { id } });
}

export async function createBlackout(locationId: string, date: string, reason?: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new PickupSettingsError("INVALID_DATE", "Date must be in YYYY-MM-DD format.");
  }
  return db.pickupBlackout.create({ data: { locationId, date: new Date(date), reason } });
}

export async function deleteBlackout(id: string) {
  await db.pickupBlackout.delete({ where: { id } });
}

/**
 * Build Spec Section 10.3: a one-off capacity override for an already
 * generated slot (e.g. extra capacity for a festival rush, or reducing
 * it below the current booked count's safe floor).
 */
export async function overrideSlotCapacity(slotId: string, capacity: number) {
  const slot = await db.pickupSlot.findUniqueOrThrow({ where: { id: slotId } });
  if (capacity < slot.bookedCount) {
    throw new PickupSettingsError(
      "BELOW_BOOKED",
      `Capacity can't go below the ${slot.bookedCount} slots already booked.`,
    );
  }
  return db.pickupSlot.update({ where: { id: slotId }, data: { capacity } });
}

export async function getSlotsForDate(locationId: string, date: string) {
  return db.pickupSlot.findMany({
    where: { locationId, date: new Date(date) },
    orderBy: { startTime: "asc" },
  });
}
