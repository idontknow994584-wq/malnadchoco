/**
 * Prices are GST-inclusive (Build Spec Section 8.1). GST rates are stored
 * as basis points (bps): 500 = 5%, 1800 = 18%. The tax contained in a
 * GST-inclusive line total is:
 *
 *   tax = round(lineTotal * rateBps / (10000 + rateBps))
 *
 * Order tax is the sum of line taxes. This is the only place that computes
 * tax — everywhere else imports from here.
 */

export function calculateLineTax(lineTotalPaise: number, gstRateBps: number): number {
  if (!Number.isInteger(lineTotalPaise)) {
    throw new Error(
      `calculateLineTax: lineTotalPaise must be an integer paise amount, got ${lineTotalPaise}`,
    );
  }
  if (!Number.isInteger(gstRateBps) || gstRateBps < 0) {
    throw new Error(
      `calculateLineTax: gstRateBps must be a non-negative integer, got ${gstRateBps}`,
    );
  }
  if (gstRateBps === 0) return 0;
  return Math.round((lineTotalPaise * gstRateBps) / (10000 + gstRateBps));
}

export interface TaxableLine {
  lineTotalPaise: number;
  gstRateBps: number;
}

/** Sum of each line's contained GST, per Section 8.1 ("Order tax is the sum of line taxes"). */
export function calculateOrderTax(lines: TaxableLine[]): number {
  return lines.reduce(
    (sum, line) => sum + calculateLineTax(line.lineTotalPaise, line.gstRateBps),
    0,
  );
}
