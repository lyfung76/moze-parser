export type RecordKind =
  | "expense"
  | "income"
  | "refund"
  | "transfer"
  | "other";

export type Transaction = {
  id: number;
  account: string;
  currency: string;
  type: string;
  kind: RecordKind;
  mainCategory: string;
  subcategory: string;
  price: number;
  fee: number;
  discount: number;
  /** Signed cash effect: Price − Fee + Discount. Expenses and Transfer Out are negative. */
  net: number;
  name: string;
  store: string;
  date: string;
  time: string;
  project: string;
  note: string;
  tags: string;
  target: string;
  postingDate: string;
  searchText: string;
};

export type ParseIssue = {
  row: number;
  message: string;
};

export type ParseResult =
  | {
      ok: true;
      transactions: Transaction[];
      issues: ParseIssue[];
      skipped: number;
    }
  | {
      ok: false;
      error: string;
      issues: ParseIssue[];
    };

export type Filters = {
  dateFrom: string;
  dateTo: string;
  accounts: string[];
  types: string[];
  mainCategories: string[];
  subcategories: string[];
  query: string;
};

export type Totals = {
  currency: string;
  spending: number;
  income: number;
  refunds: number;
  transferOut: number;
  transferIn: number;
  other: number;
  count: number;
  expenseCount: number;
  incomeCount: number;
  transferCount: number;
};
