import type { ReactNode } from "react";
import {
  formatNumber,
  formatPercent,
  formatUsd,
  tierLabel,
} from "@/lib/format";
import {
  PROVIDER_LABELS,
  QUALITY_LABELS,
  TASK_LABELS,
  type AuditReport,
  type LineResult,
  type SavingsBucket,
} from "@/lib/types";
import { LeverChart } from "./LeverChart";

interface ResultsReportProps {
  report: AuditReport;
  callout?: ReactNode;
}

function HonestyNote({
  report,
  bucket,
}: {
  report: AuditReport;
  bucket: SavingsBucket;
}) {
  const { totals } = report;
  const monthly = totals.monthlySavingsUsd;
  const optimal = totals.optimizedMonthlyUsd;
  const current = totals.currentMonthlyUsd;

  if (bucket === "high") {
    return (
      <div className="honesty-note high">
        <strong>This is worth acting on.</strong> You can cut about{" "}
        {formatUsd(monthly)}/month ({formatUsd(totals.annualSavingsUsd)}/year)
        while still meeting the quality bar you set. Each lever below is
        counted once; the Meterline option after this note is on top of the
        self-serve savings, not baked into them.
      </div>
    );
  }

  if (bucket === "moderate") {
    return (
      <div className="honesty-note">
        <strong>A real saving, not a windfall.</strong> The levers add up to{" "}
        {formatUsd(monthly)}/month ({formatUsd(totals.annualSavingsUsd)}/year)
        without lowering your stated quality bar. Start with the biggest bar;
        the order below is what keeps the total honest.
      </div>
    );
  }

  if (monthly < -0.5) {
    return (
      <div className="honesty-note low">
        <strong>No savings to claim — your quality bar costs more.</strong> The
        cheapest setup that meets the requirement you chose costs{" "}
        {formatUsd(optimal)}/month versus {formatUsd(current)}/month today, an
        increase of {formatUsd(Math.abs(monthly))}/month. Either accept the
        quality gap or budget for the upgrade. We won&apos;t hide that behind a
        fake saving.
      </div>
    );
  }

  return (
    <div className="honesty-note low">
      <strong>Already close to lean.</strong> This workload is within $50/month
      of the practical floor for the quality bar you picked: about{" "}
      {formatUsd(monthly)}/month ({formatUsd(totals.annualSavingsUsd)}/year) is
      left. No miracle to invent. Prices move, so the useful next step is a
      price-drop alert for this stack.
    </div>
  );
}

function TopOptions({ line }: { line: LineResult }) {
  return (
    <>
      <p className="top-options-heading">
        Top three options for this line — price, quality tier and trade-off
      </p>
      <table className="options-table">
        <thead>
          <tr>
            <th scope="col">Model</th>
            <th scope="col">Tier for this task</th>
            <th scope="col">List price / month</th>
            <th scope="col">Trade-off</th>
          </tr>
        </thead>
        <tbody>
          {line.topOptions.map((option) => (
            <tr
              key={option.modelId}
              className={option.isRecommended ? "recommended" : undefined}
            >
              <td data-label="Model" className="model-cell">
                {option.modelName}
                {option.isRecommended ? (
                  <span className="rec-pill">Recommended</span>
                ) : null}
                <div style={{ fontWeight: 400, fontSize: 12, color: "var(--muted)" }}>
                  {PROVIDER_LABELS[option.provider]}
                </div>
              </td>
              <td data-label="Tier">{tierLabel(option.tier)}</td>
              <td data-label="List price / month" className="num-cell">
                {formatUsd(option.baselineMonthlyUsd, { cents: true })}
              </td>
              <td data-label="Trade-off">{option.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function LineBreakdown({ line }: { line: LineResult }) {
  const savings = line.monthlySavingsUsd;
  const negative = savings < -0.0001;
  const isCurrentRecommended = line.currentModelId === line.recommendedModelId;
  const routingApplies = line.easyShare > 0 && line.easyModelId;

  return (
    <article className="result-line">
      <div className="result-line-head">
        <h4>{line.name}</h4>
        <div className="result-tags">
          <span className="tag">{TASK_LABELS[line.taskType]}</span>
          <span className="tag">{QUALITY_LABELS[line.qualityRequirement]}</span>
          <span className="tag">{formatNumber(line.requestsPerMonth)} req/mo</span>
          <span className="tag">
            {formatNumber(line.avgInputTokens)} in /{" "}
            {formatNumber(line.avgOutputTokens)} out
          </span>
          {line.qualityRequirement === "frontier" && line.upgradeRequired ? (
            <span className="tag warn">Quality gap</span>
          ) : null}
        </div>
      </div>

      <div className="result-flow">
        <div>
          <div className="flow-end-label">Current model</div>
          <div className="flow-model">{line.currentModelName}</div>
          <div className="flow-cost">
            {formatUsd(line.currentMonthlyUsd, { cents: true })}/mo
          </div>
          <div className="flow-end-label">
            {PROVIDER_LABELS[line.currentProvider]}
          </div>
        </div>
        <span className="flow-arrow" aria-hidden="true">
          →
        </span>
        <div>
          <div className="flow-end-label">
            {isCurrentRecommended ? "Keep this model" : "Recommended model"}
          </div>
          <div className={`flow-model ${isCurrentRecommended ? "" : "best"}`}>
            {line.recommendedModelName}
          </div>
          <div className="flow-cost">
            {formatUsd(line.optimizedMonthlyUsd, { cents: true })}/mo
          </div>
          <div className="flow-end-label">
            {PROVIDER_LABELS[line.recommendedProvider]} ·{" "}
            {tierLabel(line.recommendedTier)} tier
          </div>
        </div>
        <div className={`flow-saving ${negative ? "negative" : ""}`}>
          {negative
            ? `+${formatUsd(Math.abs(savings), { cents: true })}/mo cost`
            : `${formatUsd(savings, { cents: true })}/mo saved`}
        </div>
      </div>

      <p className={`line-reason ${line.upgradeRequired ? "reason-warn" : ""}`}>
        {line.reason}
      </p>

      <div className="line-levers">
        <span className="line-lever-item">
          Downgrade <strong>{formatUsd(line.levers.downgradeUsd, { cents: true })}</strong>
        </span>
        <span className="line-lever-item">
          Caching <strong>{formatUsd(line.levers.cachingUsd, { cents: true })}</strong>
        </span>
        <span className="line-lever-item">
          Batch <strong>{formatUsd(line.levers.batchUsd, { cents: true })}</strong>
        </span>
        <span className="line-lever-item">
          Routing <strong>{formatUsd(line.levers.routingUsd, { cents: true })}</strong>
        </span>
      </div>

      {routingApplies ? (
        <p className="routing-note">
          Routing assumes {formatPercent(line.easyShare)} of{" "}
          {TASK_LABELS[line.taskType].toLowerCase()} requests are simple enough
          for {line.easyModelName}; the remaining{" "}
          {formatPercent(1 - line.easyShare)} stay on{" "}
          {line.recommendedModelName}. The share is a stated assumption, not a
          measurement.
        </p>
      ) : line.qualityRequirement === "frontier" ? (
        <p className="routing-note">
          Routing is switched off because you asked to stay frontier.
        </p>
      ) : null}

      <TopOptions line={line} />
    </article>
  );
}

export function ResultsReport({ report, callout }: ResultsReportProps) {
  const { totals } = report;
  const savings = totals.monthlySavingsUsd;
  const negative = savings < -0.5;

  return (
    <div>
      <div className="headline-band">
        <div className="headline-stat">
          <div className="stat-label">Current monthly spend</div>
          <div className="stat-value">
            {formatUsd(totals.currentMonthlyUsd, { cents: false })}
          </div>
          <div className="stat-sub">At list price, before any levers</div>
        </div>
        <div className="headline-stat">
          <div className="stat-label">Optimised monthly spend</div>
          <div className="stat-value">
            {formatUsd(totals.optimizedMonthlyUsd, { cents: false })}
          </div>
          <div className="stat-sub">
            Self-serve levers only; Meterline 20% is shown separately
          </div>
        </div>
        <div className="headline-stat">
          <div className="stat-label">
            Annual savings
            <span className={`stat-badge ${negative ? "warn" : ""}`}>
              {negative
                ? "adds cost"
                : `${formatPercent(Math.max(0, totals.savingsRate))} of bill`}
            </span>
          </div>
          <div className={`stat-value savings ${negative ? "negative" : ""}`}>
            {formatUsd(totals.annualSavingsUsd, { cents: false })}
          </div>
          <div className="stat-sub">
            {formatUsd(totals.monthlySavingsUsd, { cents: false })} per month
          </div>
        </div>
      </div>

      <HonestyNote report={report} bucket={totals.bucket} />

      {callout}

      <section className="report-section" aria-labelledby="levers-heading">
        <h3 id="levers-heading">Where the savings come from</h3>
        <p className="section-sub">
          Four deterministic levers, applied in order. No dollar is discounted
          twice: caching and batch only act on the model that actually serves
          the request, and routing only moves the easy slice of what remains.
        </p>
        <LeverChart report={report} />
      </section>

      <section className="report-section" aria-labelledby="lines-heading">
        <h3 id="lines-heading">Line-by-line rewrite</h3>
        <p className="section-sub">
          {report.lineCount} workload {report.lineCount === 1 ? "line" : "lines"}.
          Each recommendation names the cheapest eligible model for your stated
          quality bar, then shows the top three options side by side.
        </p>
        <div className="line-results">
          {report.lines.map((line) => (
            <LineBreakdown key={line.id} line={line} />
          ))}
        </div>
      </section>

      <p className="report-footer-note">
        Prices are list prices checked on 21 Dec 2026 and trace to official
        provider pricing pages (US$ per 1M tokens; OpenAI short context ≤272k;
        DeepSeek peak rate; Groq cache/batch unsupported). The Meterline
        committed-capacity line assumes a flat 20% off the remaining optimised
        bill. This is an estimate, not a quote; token counts vary with
        tokenizer, retries and traffic shape.
      </p>
    </div>
  );
}
