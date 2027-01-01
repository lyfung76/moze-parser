import { roundMoney } from "./amounts.ts";
import type { Filters, Totals, Transaction } from "./types.ts";

export function emptyFilters(transactions: Transaction[]): Filters {
  const dates = transactions.map((tx) => tx.date).sort();
  return {
    dateFrom: dates[0] ?? "",
    dateTo: dates[dates.length - 1] ?? "",
    accounts: [],
    types: [],
    mainCategories: [],
    subcategories: [],
    query: "",
  };
}

function selected(values: string[], value: string): boolean {
  return values.length === 0 || values.includes(value);
}

export function applyFilters(transactions: Transaction[], filters: Filters): Transaction[] {
  const query = filters.query.trim().toLowerCase();
  return transactions.filter((tx) => {
    if (filters.dateFrom && tx.date < filters.dateFrom) return false;
    if (filters.dateTo && tx.date > filters.dateTo) return false;
    if (!selected(filters.accounts, tx.account)) return false;
    if (!selected(filters.types, tx.type)) return false;
    if (!selected(filters.mainCategories, tx.mainCategory)) return false;
    if (!selected(filters.subcategories, tx.subcategory)) return false;
    if (query && !tx.searchText.includes(query)) return false;
    return true;
  });
}

export function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "en"));
}

export function currenciesIn(transactions: Transaction[]): string[] {
  return uniqueSorted(transactions.map((tx) => tx.currency));
}

/** Spending excludes transfers. Refunds reduce spending. Income is separate. */
export function spendingOf(tx: Transaction): number {
  if (tx.kind === "expense") return roundMoney(-tx.net);
  if (tx.kind === "refund") return roundMoney(-tx.net);
  return 0;
}

export function incomeOf(tx: Transaction): number {
  return tx.kind === "income" ? tx.net : 0;
}

export function totalsFor(transactions: Transaction[], currency: string): Totals {
  const totals: Totals = {
    currency,
    spending: 0,
    income: 0,
    refunds: 0,
    transferOut: 0,
    transferIn: 0,
    other: 0,
    count: 0,
    expenseCount: 0,
    incomeCount: 0,
    transferCount: 0,
  };

  for (const tx of transactions) {
    if (tx.currency !== currency) continue;
    totals.count += 1;
    if (tx.kind === "expense") {
      totals.spending += spendingOf(tx);
      totals.expenseCount += 1;
    } else if (tx.kind === "refund") {
      totals.refunds += tx.net;
      totals.spending += spendingOf(tx);
    } else if (tx.kind === "income") {
      totals.income += incomeOf(tx);
      totals.incomeCount += 1;
    } else if (tx.kind === "transfer") {
      totals.transferCount += 1;
      if (tx.net < 0) totals.transferOut += -tx.net;
      else totals.transferIn += tx.net;
    } else {
      totals.other += tx.net;
    }
  }

  totals.spending = roundMoney(totals.spending);
  totals.income = roundMoney(totals.income);
  totals.refunds = roundMoney(totals.refunds);
  totals.transferOut = roundMoney(totals.transferOut);
  totals.transferIn = roundMoney(totals.transferIn);
  totals.other = roundMoney(totals.other);
  return totals;
}

export type Bucket = { key: string; label: string; amount: number; count: number };

export function spendingBy(
  transactions: Transaction[],
  currency: string,
  keyOf: (tx: Transaction) => string,
  labelOf: (key: string) => string = (key) => key,
): Bucket[] {
  const map = new Map<string, Bucket>();
  for (const tx of transactions) {
    if (tx.currency !== currency) continue;
    const amount = spendingOf(tx);
    if (amount === 0 && tx.kind !== "expense" && tx.kind !== "refund") continue;
    const key = keyOf(tx);
    const current = map.get(key) ?? { key, label: labelOf(key), amount: 0, count: 0 };
    current.amount = roundMoney(current.amount + amount);
    current.count += 1;
    map.set(key, current);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount || a.label.localeCompare(b.label));
}

export function spendingOverTime(
  transactions: Transaction[],
  currency: string,
  grain: "day" | "month",
): Bucket[] {
  const buckets = spendingBy(
    transactions,
    currency,
    (tx) => (grain === "day" ? tx.date : tx.date.slice(0, 7)),
  );
  return buckets.sort((a, b) => a.key.localeCompare(b.key));
}

export function daySpan(transactions: Transaction[]): number {
  if (transactions.length === 0) return 0;
  const dates = transactions.map((tx) => tx.date).sort();
  const start = Date.parse(`${dates[0]}T00:00:00Z`);
  const end = Date.parse(`${dates[dates.length - 1]}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000) + 1;
}
