import { describe, expect, it } from "vitest";
import { calculateLineTax, calculateOrderTax } from "@/lib/tax";

describe("tax helpers", () => {
  it("returns zero tax when the GST rate is zero", () => {
    expect(calculateLineTax(100000, 0)).toBe(0);
  });

  it("extracts GST-inclusive tax at 18% (1800 bps)", () => {
    // 1180 is GST-inclusive at 18%: contained tax should be 180.
    expect(calculateLineTax(1180, 1800)).toBe(180);
  });

  it("extracts GST-inclusive tax at 5% (500 bps)", () => {
    // 10500 inclusive at 5%: contained tax = 10500 * 500 / 10500 = 500.
    expect(calculateLineTax(10500, 500)).toBe(500);
  });

  it("rounds to the nearest paisa", () => {
    // 10000 * 1800 / 11800 = 1525.42... -> rounds to 1525
    expect(calculateLineTax(10000, 1800)).toBe(1525);
  });

  it("rejects a non-integer line total", () => {
    expect(() => calculateLineTax(100.5, 1800)).toThrow();
  });

  it("rejects a negative GST rate", () => {
    expect(() => calculateLineTax(100, -1)).toThrow();
  });

  it("sums tax across multiple order lines", () => {
    const total = calculateOrderTax([
      { lineTotalPaise: 1180, gstRateBps: 1800 }, // 180
      { lineTotalPaise: 10500, gstRateBps: 500 }, // 500
      { lineTotalPaise: 5000, gstRateBps: 0 }, // 0
    ]);
    expect(total).toBe(680);
  });

  it("returns zero tax for an empty order", () => {
    expect(calculateOrderTax([])).toBe(0);
  });
});
