# MOZE CSV dashboard

Interactive dashboard for MOZE expense-tracker CSV exports. Upload a file in the browser; parsing stays on your device and the export is not sent to a server.

## Run

```bash
npm install
npm run dev
```

Open the local URL Vite prints (default `http://127.0.0.1:5173`).

```bash
npm test
npm run build
```

## Use

1. In MOZE, export CSV.
2. Upload that file on the dashboard.
3. Filter by date range, account, type, main category, subcategory, and text search across name, store, note, and tags.

The sample export is not included in this repository.

## Amount rule

Net amount = **Price − Fee + Discount**.

Price is signed: expenses and Transfer Out are negative. MOZE stores Price before fee and discount, so an expense of `-750` with Discount `50` nets to `-700` (actual spend `700`). Income of `50000` with Fee `10` nets to `49990`.

- **Spending** sums Expense rows and subtracts Refunds.
- **Income** is separate.
- **Transfer Out** and **Transfer In** are shown as transfers and are not counted as spending.
- Amounts are not converted across currencies. An empty Currency is treated as HKD.

Dates are read as `DD/MM/YYYY`. Quoted fields may contain commas and line breaks.

## Limits

- Credit-card posting date is shown only when present; filters and charts use the transaction Date.
- A full export can contain both sides of a transfer. Transfer Out and Transfer In are totalled separately so one movement is not added twice into spending. The Transfers card shows Transfer Out when any outgoing transfer is in view, otherwise Transfer In.
- Receivable, Payable, Balance Adjustment, and unknown types are kept in the transaction list and left out of spending, income, and transfer totals.
- Rows with a bad date or a non-numeric amount are skipped and counted. A file without the MOZE header is rejected.
- English and Chinese MOZE headers are accepted. Record types are matched in English and Chinese.
