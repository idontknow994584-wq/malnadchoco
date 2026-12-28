import { describe, expect, it } from "vitest";
import {
  addPaise,
  formatPaise,
  multiplyPaise,
  paiseToRupees,
  rupeesToPaise,
  subtractPaise,
} from "@/lib/money";

describe("money helpers", () => {
  it("converts rupees to paise", () => {
    expect(rupeesToPaise(10)).toBe(1000);
    expect(rupeesToPaise(10.5)).toBe(1050);
  });

  it("rounds fractional paise when converting from rupees", () => {
    expect(rupeesToPaise(10.005)).toBe(1001); // 1000.5 -> round to 1001
  });

  it("converts paise to rupees", () => {
    expect(paiseToRupees(1000)).toBe(10);
    expect(paiseToRupees(1050)).toBe(10.5);
  });

  it("rejects non-integer paise everywhere", () => {
    expect(() => paiseToRupees(10.5)).toThrow();
    expect(() => addPaise(10.5, 1)).toThrow();
    expect(() => subtractPaise(10.5, 1)).toThrow();
    expect(() => multiplyPaise(10.5, 1)).toThrow();
    expect(() => formatPaise(10.5)).toThrow();
  });

  it("adds a list of paise amounts", () => {
    expect(addPaise(100, 200, 300)).toBe(600);
    expect(addPaise()).toBe(0);
  });

  it("subtracts paise amounts", () => {
    expect(subtractPaise(500, 200)).toBe(300);
  });

  it("multiplies paise by an integer quantity", () => {
    expect(multiplyPaise(150, 3)).toBe(450);
  });

  it("rejects a non-integer quantity in multiplyPaise", () => {
    expect(() => multiplyPaise(150, 1.5)).toThrow();
  });

  it("formats paise as Indian Rupee currency", () => {
    expect(formatPaise(150050)).toBe("₹1,500.50");
    expect(formatPaise(0)).toBe("₹0.00");
  });
});
