import { describe, expect, it } from "vitest";
import { formatOrderNumber } from "@/lib/order-number";

describe("formatOrderNumber", () => {
  it("formats as PREFIX-YYYYMMDD-NNNN", () => {
    expect(formatOrderNumber("ORD", new Date(Date.UTC(2026, 0, 5)), 7)).toBe(
      "ORD-20260105-0007",
    );
  });

  it("pads the sequence to 4 digits", () => {
    expect(formatOrderNumber("ORD", new Date(Date.UTC(2026, 11, 31)), 12345)).toBe(
      "ORD-20261231-12345",
    );
  });
});
