/** Build Spec Section 7.1: orderNumber format PREFIX-YYYYMMDD-NNNN. */
export function formatOrderNumber(prefix: string, date: Date, sequence: number): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const nnnn = String(sequence).padStart(4, "0");
  return `${prefix}-${yyyy}${mm}${dd}-${nnnn}`;
}
