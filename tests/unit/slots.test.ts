import { describe, expect, it } from "vitest";
import {
  checkLeadTimeAndWindow,
  generateSlotsForRule,
  isBlackoutDate,
  isSlotFull,
} from "@/lib/slots";

describe("generateSlotsForRule", () => {
  it("generates 60-minute slots across a 10:00-19:00 window", () => {
    const slots = generateSlotsForRule(
      { opensAt: "10:00", closesAt: "19:00", slotMinutes: 60, capacityPerSlot: 5 },
      "2026-01-10",
    );
    expect(slots).toHaveLength(9);
    expect(slots[0]).toEqual({
      date: "2026-01-10",
      startTime: "10:00",
      endTime: "11:00",
      capacity: 5,
    });
    expect(slots.at(-1)).toEqual({
      date: "2026-01-10",
      startTime: "18:00",
      endTime: "19:00",
      capacity: 5,
    });
  });

  it("drops a trailing partial slot that doesn't fit", () => {
    const slots = generateSlotsForRule(
      { opensAt: "10:00", closesAt: "10:45", slotMinutes: 60, capacityPerSlot: 5 },
      "2026-01-10",
    );
    expect(slots).toHaveLength(0);
  });
});

describe("checkLeadTimeAndWindow", () => {
  const now = new Date(2026, 0, 1, 12, 0); // 2026-01-01 12:00

  it("rejects a slot inside the lead time", () => {
    const result = checkLeadTimeAndWindow({
      now,
      date: "2026-01-01",
      startTime: "18:00", // only 6 hours away
      leadTimeHours: 24,
      bookingWindowDays: 14,
    });
    expect(result).toEqual({ ok: false, reason: "TOO_SOON" });
  });

  it("accepts a slot exactly on the lead-time boundary or later", () => {
    const result = checkLeadTimeAndWindow({
      now,
      date: "2026-01-03",
      startTime: "12:00", // exactly 48h away, well past 24h lead time
      leadTimeHours: 24,
      bookingWindowDays: 14,
    });
    expect(result).toEqual({ ok: true });
  });

  it("rejects a slot beyond the booking window", () => {
    const result = checkLeadTimeAndWindow({
      now,
      date: "2026-02-01", // 31 days away
      startTime: "12:00",
      leadTimeHours: 24,
      bookingWindowDays: 14,
    });
    expect(result).toEqual({ ok: false, reason: "TOO_FAR_AHEAD" });
  });
});

describe("isSlotFull", () => {
  it("is full when booked count reaches capacity", () => {
    expect(isSlotFull(5, 5)).toBe(true);
    expect(isSlotFull(4, 5)).toBe(false);
  });
});

describe("isBlackoutDate", () => {
  it("flags a date in the blackout list", () => {
    expect(isBlackoutDate("2026-01-26", ["2026-01-26", "2026-08-15"])).toBe(true);
    expect(isBlackoutDate("2026-01-01", ["2026-01-26", "2026-08-15"])).toBe(false);
  });
});
