import { db } from "@/lib/db";
import {
  checkLeadTimeAndWindow,
  generateSlotsForRule,
  isBlackoutDate,
} from "@/lib/slots";

/**
 * Pickup location/date/slot reads (Build Spec Section 8.3 step 4,
 * Section 10.2). Slot rows are created on demand (upserted) the first
 * time a date is actually requested, per Section 7's PickupSlot note.
 */

export async function getActivePickupLocations() {
  return db.pickupLocation.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
  });
}

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Every bookable date for a location within the lead time / booking window, excluding blackouts and days with no schedule. */
export async function getBookableDates(
  locationId: string,
  leadTimeHours: number,
  bookingWindowDays: number,
): Promise<string[]> {
  const [schedules, blackouts] = await Promise.all([
    db.pickupSchedule.findMany({ where: { locationId, isActive: true } }),
    db.pickupBlackout.findMany({ where: { locationId } }),
  ]);

  const scheduledWeekdays = new Set(schedules.map((s) => s.weekday));
  const blackoutKeys = blackouts.map((b) => toDateKey(b.date));

  const now = new Date();
  const dates: string[] = [];
  for (let i = 0; i <= bookingWindowDays; i++) {
    const candidate = new Date(now);
    candidate.setDate(candidate.getDate() + i);
    const dateKey = toDateKey(candidate);
    if (!scheduledWeekdays.has(candidate.getDay())) continue;
    if (isBlackoutDate(dateKey, blackoutKeys)) continue;

    // A date only truly qualifies if at least one of its slots clears the
    // lead time — a same-day date might have every slot inside the
    // 24-hour lead time and so offer nothing bookable.
    const schedule = schedules.find((s) => s.weekday === candidate.getDay());
    if (!schedule) continue;
    const slots = generateSlotsForRule(schedule, dateKey);
    const hasBookableSlot = slots.some(
      (slot) =>
        checkLeadTimeAndWindow({
          now,
          date: dateKey,
          startTime: slot.startTime,
          leadTimeHours,
          bookingWindowDays,
        }).ok,
    );
    if (hasBookableSlot) dates.push(dateKey);
  }

  return dates;
}

export interface SlotAvailability {
  id: string;
  startTime: string;
  endTime: string;
  capacity: number;
  bookedCount: number;
  remaining: number;
}

/** Slots for one date, upserting PickupSlot rows from the weekly schedule on demand. */
export async function getSlotsForDate(
  locationId: string,
  date: string,
  leadTimeHours: number,
  bookingWindowDays: number,
): Promise<SlotAvailability[]> {
  const [schedules, blackouts] = await Promise.all([
    db.pickupSchedule.findMany({
      where: {
        locationId,
        isActive: true,
        weekday: new Date(`${date}T00:00:00`).getDay(),
      },
    }),
    db.pickupBlackout.findMany({
      where: { locationId, date: new Date(`${date}T00:00:00`) },
    }),
  ]);

  if (schedules.length === 0 || blackouts.length > 0) return [];

  const schedule = schedules[0];
  const candidates = generateSlotsForRule(schedule, date);
  const now = new Date();

  const bookable = candidates.filter(
    (slot) =>
      checkLeadTimeAndWindow({
        now,
        date,
        startTime: slot.startTime,
        leadTimeHours,
        bookingWindowDays,
      }).ok,
  );

  const slots: SlotAvailability[] = [];
  for (const candidate of bookable) {
    const slot = await db.pickupSlot.upsert({
      where: {
        locationId_date_startTime: {
          locationId,
          date: new Date(`${date}T00:00:00`),
          startTime: candidate.startTime,
        },
      },
      update: {},
      create: {
        locationId,
        date: new Date(`${date}T00:00:00`),
        startTime: candidate.startTime,
        endTime: candidate.endTime,
        capacity: candidate.capacity,
        bookedCount: 0,
      },
    });
    slots.push({
      id: slot.id,
      startTime: slot.startTime,
      endTime: slot.endTime,
      capacity: slot.capacity,
      bookedCount: slot.bookedCount,
      remaining: Math.max(0, slot.capacity - slot.bookedCount),
    });
  }

  return slots;
}
