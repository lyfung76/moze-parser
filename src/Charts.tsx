import { formatMoney } from "./amounts.ts";
import { formatMonth } from "./dates.ts";
import type { Bucket } from "./analytics.ts";

type ChartProps = {
  title: string;
  buckets: Bucket[];
  currency: string;
  empty: string;
  testId: string;
};

export function TimeChart({ title, buckets, currency, empty, testId }: ChartProps) {
  const max = Math.max(0, ...buckets.map((bucket) => bucket.amount));
  const width = 640;
  const height = 220;
  const pad = { top: 16, right: 12, bottom: 36, left: 12 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  return (
    <section className="card" data-testid={testId}>
      <h2>{title}</h2>
      {buckets.length === 0 || max <= 0 ? (
        <p className="empty-inline">{empty}</p>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title} className="chart-svg">
          {buckets.map((bucket, index) => {
            const slot = innerW / buckets.length;
            const barW = Math.max(4, slot * 0.62);
            const barH = max === 0 ? 0 : (bucket.amount / max) * innerH;
            const x = pad.left + slot * index + (slot - barW) / 2;
            const y = pad.top + innerH - barH;
            const showLabel = buckets.length <= 14 || index % Math.ceil(buckets.length / 12) === 0;
            return (
              <g key={bucket.key}>
                <rect x={x} y={y} width={barW} height={barH} rx="3" className="bar-fill" />
                {showLabel ? (
                  <text x={x + barW / 2} y={height - 12} textAnchor="middle" className="chart-label">
                    {bucket.label}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      )}
      {buckets.length > 0 ? (
        <p className="chart-peak">
          Peak {formatMoney(max, currency)}
          {buckets.length === 1 ? ` in ${buckets[0]?.label}` : ""}
        </p>
      ) : null}
    </section>
  );
}

export function RankChart({ title, buckets, currency, empty, testId }: ChartProps) {
  const shown = buckets.slice(0, 10);
  const max = Math.max(0, ...shown.map((bucket) => bucket.amount));
  return (
    <section className="card" data-testid={testId}>
      <h2>{title}</h2>
      {shown.length === 0 || max <= 0 ? (
        <p className="empty-inline">{empty}</p>
      ) : (
        <ul className="rank-list">
          {shown.map((bucket) => (
            <li key={bucket.key}>
              <div className="rank-meta">
                <span>{bucket.label}</span>
                <span>
                  {formatMoney(bucket.amount, currency)}
                  <small> · {bucket.count}</small>
                </span>
              </div>
              <div className="rank-track">
                <div className="rank-bar" style={{ width: `${(bucket.amount / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {buckets.length > shown.length ? (
        <p className="chart-peak">Showing the top {shown.length} of {buckets.length}.</p>
      ) : null}
    </section>
  );
}

export function monthBuckets(buckets: Bucket[]): Bucket[] {
  return buckets.map((bucket) => ({ ...bucket, label: formatMonth(bucket.key) }));
}

export function dayBuckets(buckets: Bucket[]): Bucket[] {
  return buckets.map((bucket) => {
    const [, month, day] = bucket.key.split("-");
    return { ...bucket, label: `${day}/${month}` };
  });
}
