/**
 * Pure pickup-slot scheduling math (Build Spec Section 2 "Default pickup
 * rules", Section 8.3 step 4). No database access here — this is the
 * unit-testable rule engine; `services/pickup.service.ts` (Milestone 4)
 * calls into this and does the actual slot upsert/reservation.
 *
 * All times are plain "HH:MM" 24-hour strings and bookingNow/date are
 * assumed to already be in Asia/Kolkata — callers convert at the edges.
 */

export interface PickupScheduleRule {
  weekday: number; // 0 (Sunday) to 6 (Saturday)
  opensAt: string; // "10:00"
  closesAt: string; // "19:00"
  slotMinutes: number;
  capacityPerSlot: number;
  isActive: boolean;
}

export interface SlotCandidate {
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  capacity: number;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60)
    .toString()
    .padStart(2, "0");
  const m = (minutes % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

/** Builds every slot a schedule rule produces for one date, e.g. 10:00-19:00 in 60-min steps. */
export function generateSlotsForRule(
  rule: Pick<
    PickupScheduleRule,
    "opensAt" | "closesAt" | "slotMinutes" | "capacityPerSlot"
  >,
  date: string,
): SlotCandidate[] {
  const open = timeToMinutes(rule.opensAt);
  const close = timeToMinutes(rule.closesAt);
  const slots: SlotCandidate[] = [];
  for (let start = open; start + rule.slotMinutes <= close; start += rule.slotMinutes) {
    slots.push({
      date,
      startTime: minutesToTime(start),
      endTime: minutesToTime(start + rule.slotMinutes),
      capacity: rule.capacityPerSlot,
    });
  }
  return slots;
}

export interface LeadTimeCheckInput {
  /** The moment the check runs, as an ISO datetime in Asia/Kolkata. */
  now: Date;
  /** The candidate pickup date, "YYYY-MM-DD". */
  date: string;
  /** The candidate pickup slot start time, "HH:MM". */
  startTime: string;
  leadTimeHours: number;
  bookingWindowDays: number;
}

export interface LeadTimeCheckResult {
  ok: boolean;
  reason?: "TOO_SOON" | "TOO_FAR_AHEAD";
}

/** Validates lead time (Section 2: default 24h) and the booking window (default 14 days). */
export function checkLeadTimeAndWindow(input: LeadTimeCheckInput): LeadTimeCheckResult {
  const [year, month, day] = input.date.split("-").map(Number);
  const [hour, minute] = input.startTime.split(":").map(Number);
  const slotStart = new Date(year, month - 1, day, hour, minute);

  const earliestAllowed = new Date(
    input.now.getTime() + input.leadTimeHours * 60 * 60 * 1000,
  );
  if (slotStart < earliestAllowed) {
    return { ok: false, reason: "TOO_SOON" };
  }

  const latestAllowed = new Date(
    input.now.getTime() + input.bookingWindowDays * 24 * 60 * 60 * 1000,
  );
  if (slotStart > latestAllowed) {
    return { ok: false, reason: "TOO_FAR_AHEAD" };
  }

  return { ok: true };
}

export function isSlotFull(bookedCount: number, capacity: number): boolean {
  return bookedCount >= capacity;
}

export function isBlackoutDate(date: string, blackoutDates: string[]): boolean {
  return blackoutDates.includes(date);
}
