/**
 * All money in this app is an integer number of paise (1 rupee = 100
 * paise). Never use floats for money arithmetic — this file is the only
 * place that touches money math (Build Spec Section 8.1). Everywhere else
 * imports from here.
 */

const PAISE_PER_RUPEE = 100;

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new Error(`rupeesToPaise: not a finite number: ${rupees}`);
  }
  return Math.round(rupees * PAISE_PER_RUPEE);
}

export function paiseToRupees(paise: number): number {
  assertInteger(paise, "paiseToRupees");
  return paise / PAISE_PER_RUPEE;
}

/** Formats paise as an Indian Rupee currency string, e.g. 150050 -> "₹1,500.50". */
export function formatPaise(paise: number): string {
  assertInteger(paise, "formatPaise");
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(paiseToRupees(paise));
}

export function addPaise(...amounts: number[]): number {
  return amounts.reduce((sum, amount) => {
    assertInteger(amount, "addPaise");
    return sum + amount;
  }, 0);
}

export function subtractPaise(a: number, b: number): number {
  assertInteger(a, "subtractPaise");
  assertInteger(b, "subtractPaise");
  return a - b;
}

export function multiplyPaise(paise: number, quantity: number): number {
  assertInteger(paise, "multiplyPaise");
  if (!Number.isInteger(quantity)) {
    throw new Error(`multiplyPaise: quantity must be an integer: ${quantity}`);
  }
  return paise * quantity;
}

function assertInteger(value: number, caller: string): void {
  if (!Number.isInteger(value)) {
    throw new Error(`${caller}: expected an integer number of paise, got ${value}`);
  }
}
