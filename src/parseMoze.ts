import { netAmount, parseMoney } from "./amounts.ts";
import { parseCsv } from "./csv.ts";
import { parseDmy } from "./dates.ts";
import type { ParseIssue, ParseResult, RecordKind, Transaction } from "./types.ts";

const HEADER_ALIASES: Record<string, string[]> = {
  account: ["account", "帳戶", "账户"],
  currency: ["currency", "幣種", "币种"],
  type: ["type", "record type", "記錄類型", "记录类型", "類型", "类型"],
  mainCategory: ["main category", "主類別", "主类别"],
  subcategory: ["subcategory", "sub category", "子類別", "子类别"],
  price: ["price", "amount", "金額", "金额"],
  fee: ["fee", "手續費", "手续费"],
  discount: ["discount", "折扣"],
  name: ["name", "名稱", "名称"],
  store: ["store", "merchant", "商家"],
  date: ["date", "日期"],
  time: ["time", "時間", "时间"],
  project: ["project", "專案", "专案", "项目"],
  note: ["note", "description", "描述", "備註", "备注"],
  tags: ["tags", "標籤", "标签"],
  target: ["target", "counterparty", "對象", "对象"],
  postingDate: ["posting date", "入帳日", "入账日"],
};

const REQUIRED = [
  "account",
  "type",
  "mainCategory",
  "subcategory",
  "price",
  "date",
] as const;

const TYPE_KIND: Record<string, RecordKind> = {
  expense: "expense",
  支出: "expense",
  income: "income",
  收入: "income",
  refund: "refund",
  退款: "refund",
  "transfer out": "transfer",
  "transfer in": "transfer",
  轉出: "transfer",
  转出: "transfer",
  轉入: "transfer",
  转入: "transfer",
};

function normalizeHeader(value: string): string {
  return value.replace(/^\uFEFF/, "").trim().toLowerCase();
}

function mapHeaders(headerRow: string[]): Map<string, number> | null {
  const indexByHeader = new Map<string, number>();
  headerRow.forEach((header, index) => {
    indexByHeader.set(normalizeHeader(header), index);
  });

  const mapped = new Map<string, number>();
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    for (const alias of aliases) {
      const index = indexByHeader.get(alias);
      if (index !== undefined) {
        mapped.set(field, index);
        break;
      }
    }
  }
  if (REQUIRED.some((field) => !mapped.has(field))) return null;
  return mapped;
}

function cell(row: string[], columns: Map<string, number>, field: string): string {
  const index = columns.get(field);
  if (index === undefined) return "";
  return row[index] ?? "";
}

function kindFor(type: string): RecordKind {
  return TYPE_KIND[type.trim().toLowerCase()] ?? TYPE_KIND[type.trim()] ?? "other";
}

export function parseMozeCsv(text: string): ParseResult {
  if (!text.trim()) {
    return { ok: false, error: "The file is empty.", issues: [] };
  }

  let rows: string[][];
  try {
    rows = parseCsv(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read the CSV.";
    return { ok: false, error: message, issues: [] };
  }

  if (rows.length === 0) {
    return { ok: false, error: "The file is empty.", issues: [] };
  }

  const columns = mapHeaders(rows[0]);
  if (!columns) {
    return {
      ok: false,
      error:
        "This does not look like a MOZE export. The header needs Account, Type, Main Category, Subcategory, Price, and Date.",
      issues: [],
    };
  }

  if (rows.length === 1) {
    return {
      ok: false,
      error: "The file has a MOZE header but no transactions.",
      issues: [],
    };
  }

  const transactions: Transaction[] = [];
  const issues: ParseIssue[] = [];
  let skipped = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    const rowNumber = i + 1;
    const account = cell(row, columns, "account").trim();
    const type = cell(row, columns, "type").trim();
    const mainCategory = cell(row, columns, "mainCategory").trim();
    const subcategory = cell(row, columns, "subcategory").trim();
    const dateRaw = cell(row, columns, "date").trim();
    const price = parseMoney(cell(row, columns, "price"));
    const fee = parseMoney(cell(row, columns, "fee"));
    const discount = parseMoney(cell(row, columns, "discount"));
    const date = parseDmy(dateRaw);

    if (!account || !type || !mainCategory || !subcategory || !dateRaw) {
      skipped += 1;
      issues.push({ row: rowNumber, message: "Missing a required field." });
      continue;
    }
    if (price === null || fee === null || discount === null) {
      skipped += 1;
      issues.push({ row: rowNumber, message: "Price, Fee, or Discount is not a number." });
      continue;
    }
    if (!date) {
      skipped += 1;
      issues.push({
        row: rowNumber,
        message: `Date "${dateRaw}" is not DD/MM/YYYY.`,
      });
      continue;
    }

    const name = cell(row, columns, "name").trim();
    const store = cell(row, columns, "store").trim();
    const note = cell(row, columns, "note").trim();
    const tags = cell(row, columns, "tags").trim();
    const currency = cell(row, columns, "currency").trim().toUpperCase() || "HKD";
    const postingRaw = cell(row, columns, "postingDate").trim();
    const postingDate = postingRaw ? parseDmy(postingRaw) ?? "" : "";

    transactions.push({
      id: transactions.length + 1,
      account,
      currency,
      type,
      kind: kindFor(type),
      mainCategory,
      subcategory,
      price,
      fee,
      discount,
      net: netAmount(price, fee, discount),
      name,
      store,
      date,
      time: cell(row, columns, "time").trim(),
      project: cell(row, columns, "project").trim(),
      note,
      tags,
      target: cell(row, columns, "target").trim(),
      postingDate,
      searchText: `${name}\n${store}\n${note}\n${tags}`.toLowerCase(),
    });
  }

  if (transactions.length === 0) {
    return {
      ok: false,
      error: "No transactions could be read from this file.",
      issues,
    };
  }

  return { ok: true, transactions, issues, skipped };
}
