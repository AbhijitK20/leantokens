import { formatNumber, formatUsd } from "@/lib/format";
import type { AuditReport } from "@/lib/types";

interface LeverChartProps {
  report: AuditReport;
}

export function LeverChart({ report }: LeverChartProps) {
  const { totals } = report;
  const current = totals.currentMonthlyUsd;

  const levers = [
    {
      key: "downgrade",
      label: "Model swap",
      sub: "Cheapest eligible tier",
      value: totals.levers.downgradeUsd,
      className: "downgrade",
    },
    {
      key: "caching",
      label: "Prompt caching",
      sub: "Repeated prefixes",
      value: totals.levers.cachingUsd,
      className: "caching",
    },
    {
      key: "batch",
      label: "Batch pricing",
      sub: "Traffic that can wait",
      value: totals.levers.batchUsd,
      className: "batch",
    },
    {
      key: "routing",
      label: "Routing",
      sub: "Easy requests → small model",
      value: totals.levers.routingUsd,
      className: "routing",
    },
  ];

  const positiveLevers = levers.filter((lever) => lever.value > 0.00001);
  const allNonNegative = levers.every((lever) => lever.value >= -0.00001);
  const canStack =
    allNonNegative &&
    current > 0 &&
    totals.optimizedMonthlyUsd >= 0 &&
    positiveLevers.length > 0;

  const maxAbs = Math.max(...levers.map((lever) => Math.abs(lever.value)), 1);

  const formatLever = (value: number): string => {
    if (Math.abs(value) < 0.005) return "$0";
    return formatUsd(value, { cents: true });
  };

  return (
    <div className="lever-chart">
      <div className="stack-card">
        <p className="stack-title">
          {formatUsd(current)} today, split by where it goes
        </p>
        {canStack ? (
          <>
            <div
              className="stacked-bar"
              role="img"
              aria-label={`Stacked bar: remaining optimised spend ${formatUsd(
                totals.optimizedMonthlyUsd,
              )} plus lever savings totaling ${formatUsd(
                totals.monthlySavingsUsd,
              )} equals current spend ${formatUsd(current)}`}
            >
              <span
                className="stacked-seg remaining"
                style={{
                  width: `${Math.max(
                    0,
                    (totals.optimizedMonthlyUsd / current) * 100,
                  )}%`,
                }}
              />
              {positiveLevers.map((lever, index) => (
                <span
                  key={lever.key}
                  className={`stacked-seg ${lever.className}`}
                  style={{
                    width: `${(lever.value / current) * 100}%`,
                    animationDelay: `${160 + index * 85}ms`,
                  }}
                />
              ))}
            </div>
            <div className="stack-legend" aria-hidden="true">
              <span>
                <span className="legend-dot remaining" />
                Remaining bill
              </span>
              {positiveLevers.map((lever) => (
                <span key={lever.key}>
                  <span className={`legend-dot ${lever.className}`} />
                  {lever.label}
                </span>
              ))}
            </div>
            <p className="stack-meta">
              Remaining {formatUsd(totals.optimizedMonthlyUsd)} + savings{" "}
              {formatUsd(totals.monthlySavingsUsd)} ={" "}
              {formatUsd(current)} current spend
            </p>
          </>
        ) : (
          <p className="stack-meta">
            No positive savings stack to draw for this workload — the lever
            bars on the right show exactly where the money moves (including any
            quality-bar upgrade cost).
          </p>
        )}
      </div>

      <div className="lever-rows" aria-hidden="true">
        {levers.map((lever, index) => {
          const width =
            Math.abs(lever.value) < 0.005
              ? 0
              : Math.max(2, (Math.abs(lever.value) / maxAbs) * 100);
          const negative = lever.value < -0.00001;
          return (
            <div className="lever-row" key={lever.key}>
              <span className="lever-name">
                {lever.label}
                <small>{lever.sub}</small>
              </span>
              <span className="lever-track">
                <span
                  className={`lever-fill ${lever.className} ${
                    negative ? "negative" : ""
                  }`}
                  style={{
                    width: `${width}%`,
                    animationDelay: `${180 + index * 90}ms`,
                  }}
                />
              </span>
              <span className={`lever-amount ${negative ? "negative" : ""}`}>
                {negative ? formatLever(lever.value) : formatLever(Math.max(0, lever.value))}
              </span>
            </div>
          );
        })}
        <p className="lever-order-note">
          Applied once, in order: cheaper model → caching → batch → routing on
          the remaining traffic. Caching and batch discounts only apply to the
          model that ends up serving the request.
        </p>
      </div>

      <div className="sr-only">
        <table>
          <caption>How much each lever contributes per month</caption>
          <thead>
            <tr>
              <th scope="col">Lever</th>
              <th scope="col">Monthly contribution (USD)</th>
            </tr>
          </thead>
          <tbody>
            {levers.map((lever) => (
              <tr key={lever.key}>
                <th scope="row">{lever.label}</th>
                <td>{lever.value.toFixed(2)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row">Current monthly spend</th>
              <td>{current.toFixed(2)}</td>
            </tr>
            <tr>
              <th scope="row">Optimised monthly spend</th>
              <td>{totals.optimizedMonthlyUsd.toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function resultCountLabel(report: AuditReport): string {
  return `${formatNumber(report.lineCount)} workload ${
    report.lineCount === 1 ? "line" : "lines"
  }`;
}
