import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { netAmount } from "./amounts.ts";
import { applyFilters, emptyFilters, totalsFor } from "./analytics.ts";
import { parseCsv } from "./csv.ts";
import { parseDmy } from "./dates.ts";
import { parseMozeCsv } from "./parseMoze.ts";

const HEADER =
  "Account,Currency,Type,Main Category,Subcategory,Price,Fee,Discount,Name,Store,Date,Time,Project,Note,Tags,Target,Posting Date";

describe("csv", () => {
  it("keeps newlines inside quoted notes", () => {
    const rows = parseCsv('a,b\n"line1\nline2",c\n');
    assert.deepEqual(rows, [
      ["a", "b"],
      ["line1\nline2", "c"],
    ]);
  });
});

describe("dates", () => {
  it("reads DD/MM/YYYY", () => {
    assert.equal(parseDmy("02/01/2026"), "2026-01-02");
    assert.equal(parseDmy("31/02/2026"), null);
  });
});

describe("amounts", () => {
  it("applies fee and discount to the signed price", () => {
    assert.equal(netAmount(-750, 0, 50), -700);
    assert.equal(netAmount(-750, 10, 0), -760);
    assert.equal(netAmount(50000, 10, 0), 49990);
  });
});

describe("moze parse and totals", () => {
  const csv = [
    HEADER,
    "Cash,HKD,Expense,Food,Lunch,-750,0,50,Set lunch,Cafe,02/01/2026,12:00,,,\"note, with comma\",#Lunch,,",
    "Cash,HKD,Income,Income,Salary,50000,10,0,Pay,,03/01/2026,09:00,,,,,",
    "Bank,HKD,Transfer Out,Transfer,Transfer,-2000,0,0,Move,,04/01/2026,10:00,,,,,",
    'Bank,HKD,Expense,Food,Dinner,-80,0,0,,,05/01/2026,19:00,,"multi\nline note",,,',
    "Bank,HKD,Refund,Food,Dinner,20,0,0,,,06/01/2026,19:00,,,,,",
  ].join("\n");

  it("parses quoted notes and separates transfers from spending", () => {
    const parsed = parseMozeCsv(csv);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.transactions.length, 5);
    assert.equal(parsed.transactions[3]?.note, "multi\nline note");

    const totals = totalsFor(parsed.transactions, "HKD");
    assert.equal(totals.spending, 760);
    assert.equal(totals.income, 49990);
    assert.equal(totals.transferOut, 2000);
    assert.equal(totals.refunds, 20);
  });

  it("filters change spending", () => {
    const parsed = parseMozeCsv(csv);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const filters = emptyFilters(parsed.transactions);
    filters.mainCategories = ["Food"];
    filters.query = "lunch";
    const filtered = applyFilters(parsed.transactions, filters);
    assert.equal(filtered.length, 1);
    assert.equal(totalsFor(filtered, "HKD").spending, 700);
  });

  it("rejects a non-MOZE file", () => {
    const parsed = parseMozeCsv("name,value\nhello,1\n");
    assert.equal(parsed.ok, false);
  });
});
