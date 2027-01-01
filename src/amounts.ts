/**
 * MOZE stores Price before fee and discount.
 * Net cash effect = Price − Fee + Discount.
 * A −750 expense with Discount 50 nets to −700 (actual spend 700).
 * A 50,000 income with Fee 10 nets to 49,990.
 */
export function netAmount(price: number, fee: number, discount: number): number {
  return roundMoney(price - fee + discount);
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function parseMoney(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return 0;
  if (!/^[+-]?\d+(\.\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function formatMoney(amount: number, currency: string): string {
  const code = currency || "HKD";
  try {
    return new Intl.NumberFormat("en-HK", {
      style: "currency",
      currency: code,
      currencyDisplay: "code",
    }).format(amount);
  } catch {
    return `${code} ${amount.toFixed(2)}`;
  }
}
