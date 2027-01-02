import { useMemo, useRef, useState } from "react";
import {
  applyFilters,
  currenciesIn,
  daySpan,
  emptyFilters,
  spendingBy,
  spendingOverTime,
  totalsFor,
  uniqueSorted,
} from "./analytics.ts";
import { formatMoney } from "./amounts.ts";
import { dayBuckets, monthBuckets, RankChart, TimeChart } from "./Charts.tsx";
import { formatDmy } from "./dates.ts";
import { MultiSelect } from "./MultiSelect.tsx";
import { parseMozeCsv } from "./parseMoze.ts";
import type { Filters, ParseIssue, Transaction } from "./types.ts";

const PAGE_SIZE = 40;

type Loaded = {
  fileName: string;
  transactions: Transaction[];
  issues: ParseIssue[];
  skipped: number;
};

export function App() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters | null>(null);
  const [currency, setCurrency] = useState("HKD");
  const [page, setPage] = useState(0);
  const [dragOver, setDragOver] = useState(false);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const name = file.name.toLowerCase();
    if (!name.endsWith(".csv") && file.type !== "text/csv" && file.type !== "application/vnd.ms-excel") {
      setLoaded(null);
      setFilters(null);
      setError("Choose a MOZE CSV export. Other file types are not read.");
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseMozeCsv(text);
      if (!parsed.ok) {
        setLoaded(null);
        setFilters(null);
        setError(parsed.error);
        return;
      }
      const nextCurrency = currenciesIn(parsed.transactions)[0] ?? "HKD";
      setLoaded({
        fileName: file.name,
        transactions: parsed.transactions,
        issues: parsed.issues,
        skipped: parsed.skipped,
      });
      setFilters(emptyFilters(parsed.transactions));
      setCurrency(nextCurrency);
      setPage(0);
    } catch {
      setLoaded(null);
      setFilters(null);
      setError("The file could not be read in this browser.");
    }
  };

  const filtered = useMemo(() => {
    if (!loaded || !filters) return [];
    return applyFilters(loaded.transactions, filters);
  }, [loaded, filters]);

  const currencies = loaded ? currenciesIn(loaded.transactions) : [];
  const totals = totalsFor(filtered, currency);
  const grain = daySpan(filtered) > 0 && daySpan(filtered) <= 45 ? "day" : "month";
  const timeBuckets =
    grain === "day"
      ? dayBuckets(spendingOverTime(filtered, currency, "day"))
      : monthBuckets(spendingOverTime(filtered, currency, "month"));
  const categoryBuckets = spendingBy(filtered, currency, (tx) => tx.mainCategory);
  const accountBuckets = spendingBy(filtered, currency, (tx) => tx.account);

  const accounts = loaded ? uniqueSorted(loaded.transactions.map((tx) => tx.account)) : [];
  const types = loaded ? uniqueSorted(loaded.transactions.map((tx) => tx.type)) : [];
  const mainCategories = loaded
    ? uniqueSorted(loaded.transactions.map((tx) => tx.mainCategory))
    : [];
  const subcategoryOptions = loaded
    ? uniqueSorted(
        loaded.transactions
          .filter(
            (tx) =>
              !filters ||
              filters.mainCategories.length === 0 ||
              filters.mainCategories.includes(tx.mainCategory),
          )
          .map((tx) => tx.subcategory),
      )
    : [];

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.id - a.id)
    .slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const updateFilters = (patch: Partial<Filters>) => {
    setFilters((current) => (current ? { ...current, ...patch } : current));
    setPage(0);
  };

  const resetFilters = () => {
    if (!loaded) return;
    setFilters(emptyFilters(loaded.transactions));
    setPage(0);
  };

  return (
    <>
      <header className="mast">
        <div className="wordmark">MOZE</div>
        <span className="mast-file">{loaded ? loaded.fileName : "No file loaded"}</span>
        <div
          className={`dropzone ${dragOver ? "is-over" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            void readFile(event.dataTransfer.files[0]);
          }}
        >
          <input
            ref={inputRef}
            data-testid="csv-input"
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => {
              void readFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <button type="button" className="primary" onClick={() => inputRef.current?.click()}>
            {loaded ? "Replace CSV" : "Upload MOZE CSV"}
          </button>
        </div>
      </header>

      <div className="page">
        <section className="intro">
          <div>
            <h1>See spending with transfers kept apart</h1>
            <p>
              Upload a MOZE CSV. The file stays in this browser and is not sent to a server.
            </p>
          </div>
        </section>

        <aside className="rule" data-testid="amount-rule">
          <strong>Amount rule.</strong> Net = Price − Fee + Discount. Price is signed, so an expense
          is negative. Spending uses Expense rows and subtracts Refunds. Income is separate. Transfer
          Out and Transfer In are shown on their own and are not counted as spending. Amounts stay in
          the row currency and are not converted. An empty Currency is treated as HKD.
        </aside>

        {error ? (
          <section className="banner error" data-testid="error-state" role="alert">
            <h2>Could not analyse this file</h2>
            <p>{error}</p>
          </section>
        ) : null}

        {!loaded && !error ? (
          <section className="banner" data-testid="empty-state">
            <h2>No export loaded</h2>
            <p>
              Export CSV from MOZE, then upload it here. Dates are read as DD/MM/YYYY. Notes may
              contain line breaks. You can also drop the file on the upload button.
            </p>
          </section>
        ) : null}

        {loaded && filters ? (
          <>
            {loaded.skipped > 0 ? (
              <section className="banner warn" data-testid="parse-warnings">
                <h2>
                  Skipped {loaded.skipped} row{loaded.skipped === 1 ? "" : "s"}
                </h2>
                <p>
                  {loaded.issues
                    .slice(0, 5)
                    .map((issue) => `Row ${issue.row}: ${issue.message}`)
                    .join(" ")}
                </p>
              </section>
            ) : null}

            <section className="filters" data-testid="filters">
              <div className="filters-head">
                <h2>Filters</h2>
                <button
                  type="button"
                  className="text-button"
                  onClick={resetFilters}
                  data-testid="reset-filters"
                >
                  Reset filters
                </button>
              </div>
              <p className="filter-hint">
                CSV dates are read as DD/MM/YYYY. The calendar controls follow the browser locale.
              </p>
              <div className="filter-grid">
                <label className="field">
                  <span className="field-label">From</span>
                  <input
                    data-testid="date-from"
                    type="date"
                    value={filters.dateFrom}
                    onChange={(event) => updateFilters({ dateFrom: event.target.value })}
                  />
                </label>
                <label className="field">
                  <span className="field-label">To</span>
                  <input
                    data-testid="date-to"
                    type="date"
                    value={filters.dateTo}
                    onChange={(event) => updateFilters({ dateTo: event.target.value })}
                  />
                </label>
                <MultiSelect
                  label="Account"
                  testId="filter-account"
                  options={accounts}
                  value={filters.accounts}
                  onChange={(accounts) => updateFilters({ accounts })}
                />
                <MultiSelect
                  label="Type"
                  testId="filter-type"
                  options={types}
                  value={filters.types}
                  onChange={(types) => updateFilters({ types })}
                />
                <MultiSelect
                  label="Main category"
                  testId="filter-main"
                  options={mainCategories}
                  value={filters.mainCategories}
                  onChange={(mainCategories) =>
                    updateFilters({
                      mainCategories,
                      subcategories: filters.subcategories.filter((sub) =>
                        loaded.transactions.some(
                          (tx) =>
                            tx.subcategory === sub &&
                            (mainCategories.length === 0 || mainCategories.includes(tx.mainCategory)),
                        ),
                      ),
                    })
                  }
                />
                <MultiSelect
                  label="Subcategory"
                  testId="filter-sub"
                  options={subcategoryOptions}
                  value={filters.subcategories}
                  onChange={(subcategories) => updateFilters({ subcategories })}
                />
                <label className="field search-field">
                  <span className="field-label">Search name, store, note, tags</span>
                  <input
                    data-testid="search"
                    type="search"
                    placeholder="Search"
                    value={filters.query}
                    onChange={(event) => updateFilters({ query: event.target.value })}
                  />
                </label>
                {currencies.length > 1 ? (
                  <label className="field">
                    <span className="field-label">Currency totals</span>
                    <select
                      data-testid="currency"
                      value={currency}
                      onChange={(event) => setCurrency(event.target.value)}
                    >
                      {currencies.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>
            </section>

            {filtered.length === 0 ? (
              <section className="banner" data-testid="no-matches">
                <h2>No transactions match these filters</h2>
                <p>Widen the date range or clear a filter to see rows again.</p>
              </section>
            ) : null}

            <section className="totals" data-testid="totals">
              <article className="total spend">
                <p>Spending</p>
                <strong data-testid="total-spending">{formatMoney(totals.spending, currency)}</strong>
                <span>
                  {totals.expenseCount} expense{totals.expenseCount === 1 ? "" : "s"}
                  {totals.refunds ? `, refunds ${formatMoney(totals.refunds, currency)}` : ""}
                </span>
              </article>
              <article className="total income">
                <p>Income</p>
                <strong data-testid="total-income">{formatMoney(totals.income, currency)}</strong>
                <span>
                  {totals.incomeCount} income row{totals.incomeCount === 1 ? "" : "s"}
                </span>
              </article>
              <article className="total transfer">
                <p>Transfers</p>
                <strong data-testid="total-transfers">
                  {formatMoney(totals.transferOut || totals.transferIn, currency)}
                </strong>
                <span>
                  Out {formatMoney(totals.transferOut, currency)}, in{" "}
                  {formatMoney(totals.transferIn, currency)}
                </span>
              </article>
              <article className="total">
                <p>Rows in view</p>
                <strong data-testid="total-count">{filtered.length}</strong>
                <span>
                  {totals.count} in {currency}
                  {currencies.length > 1 ? ". Other currencies are listed separately" : ""}
                </span>
              </article>
            </section>

            <div className="charts">
              <TimeChart
                title={grain === "day" ? "Spending by day" : "Spending by month"}
                testId="chart-time"
                buckets={timeBuckets}
                currency={currency}
                empty="No spending in this filter."
              />
              <RankChart
                title="Spending by main category"
                testId="chart-category"
                buckets={categoryBuckets}
                currency={currency}
                empty="No spending in this filter."
              />
              <RankChart
                title="Spending by account"
                testId="chart-account"
                buckets={accountBuckets}
                currency={currency}
                empty="No spending in this filter."
              />
            </div>

            <section className="ledger" data-testid="transaction-list">
              <div className="filters-head">
                <h2>Transactions</h2>
                <p className="section-note">
                  {filtered.length} matching, page {safePage + 1} of {pageCount}
                </p>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Account</th>
                      <th>Type</th>
                      <th>Category</th>
                      <th>Name or store</th>
                      <th>Note</th>
                      <th className="num">Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((tx) => (
                      <tr key={tx.id}>
                        <td>
                          {formatDmy(tx.date)}
                          {tx.time ? <small>{tx.time}</small> : null}
                        </td>
                        <td>{tx.account}</td>
                        <td>{tx.type}</td>
                        <td>
                          {tx.mainCategory}
                          <small>{tx.subcategory}</small>
                        </td>
                        <td>
                          {tx.name || tx.store || "None"}
                          {tx.name && tx.store ? <small>{tx.store}</small> : null}
                          {tx.tags ? <small className="tags">{tx.tags}</small> : null}
                        </td>
                        <td className="note">{tx.note || "None"}</td>
                        <td className={`num ${tx.kind === "transfer" ? "is-transfer" : ""}`}>
                          {formatMoney(tx.net, tx.currency)}
                          {tx.fee || tx.discount ? (
                            <small>
                              price {tx.price}
                              {tx.fee ? `, fee ${tx.fee}` : ""}
                              {tx.discount ? `, discount ${tx.discount}` : ""}
                            </small>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pager">
                <button
                  type="button"
                  className="text-button"
                  disabled={safePage === 0}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="text-button"
                  disabled={safePage >= pageCount - 1}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </>
  );
}
