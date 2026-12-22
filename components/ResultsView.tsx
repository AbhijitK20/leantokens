"use client";

import { useState } from "react";
import Link from "next/link";
import { formatPercent, formatUsd } from "@/lib/format";
import type { AuditReport } from "@/lib/types";
import { ResultsReport } from "./ResultsReport";
import { LeadForm } from "./LeadForm";
import { CheckIcon, CopyIcon } from "./Icons";

type Variant = "private" | "public" | "sample";

interface ResultsViewProps {
  report: AuditReport;
  slug: string | null;
  variant?: Variant;
  onEdit?: () => void;
}

export function ResultsView({
  report,
  slug,
  variant = "private",
  onEdit,
}: ResultsViewProps) {
  const [callRequested, setCallRequested] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedError, setCopiedError] = useState(false);
  const publicPath = slug ? `/r/${slug}` : "";

  async function copyLink() {
    if (!slug) return;
    try {
      const absoluteUrl = new URL(`/r/${slug}`, window.location.origin).toString();
      await navigator.clipboard.writeText(absoluteUrl);
      setCopied(true);
      setCopiedError(false);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopiedError(true);
    }
  }

  function handleCapacityRequest() {
    setCallRequested(true);
    window.setTimeout(() => {
      document
        .getElementById("lead-form")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 30);
  }

  const { totals } = report;
  const bucket = totals.bucket;
  const isSample = variant === "sample";
  const Heading = variant === "private" ? "h2" : "h1";

  const headingText =
    variant === "private"
      ? "The bill, rewritten."
      : variant === "sample"
        ? "A sample audit: support bot plus nightly tagging."
        : totals.annualSavingsUsd > 0
          ? `This LLM stack can cut ${formatUsd(totals.annualSavingsUsd, {
              cents: false,
            })} a year.`
          : "This LLM stack is already near its floor.";

  const isGap = totals.monthlySavingsUsd < -0.5;
  const sealValue = `${isGap ? "+" : ""}${formatPercent(
    Math.abs(totals.savingsRate),
  )}`;
  const sealLabel = isGap ? "cost gap" : "of bill saved";

  const meterlineCallout =
    bucket === "high" ? (
      <section className="meterline-callout" aria-labelledby="meterline-heading">
        <div>
          <p className="callout-label">Meterline committed capacity</p>
          <h2 id="meterline-heading">
            Take another {formatUsd(totals.meterline.extraMonthlyUsd)}/mo off
            the optimised bill.
          </h2>
          <p>
            Meterline sells committed-use API capacity at a flat 20% below list
            price. On this workload that is{" "}
            {formatUsd(totals.meterline.extraMonthlyUsd)}/month on top of the
            self-serve savings above — same model mix, you just pre-commit the
            capacity you already use.
          </p>
          {isSample ? (
            <Link className="btn btn-lime" href="/#audit">
              Audit your own numbers
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-lime"
              onClick={handleCapacityRequest}
            >
              Request a 15-minute capacity review
            </button>
          )}
        </div>
        <div className="capacity-math" aria-label="Meterline capacity math">
          <div className="capacity-row">
            <span>Current list bill</span>
            <strong>{formatUsd(totals.currentMonthlyUsd)}/mo</strong>
          </div>
          <div className="capacity-row">
            <span>After self-serve levers</span>
            <strong>{formatUsd(totals.optimizedMonthlyUsd)}/mo</strong>
          </div>
          <div className="capacity-row">
            <span>Meterline 20% on remaining</span>
            <strong>
              −{formatUsd(totals.meterline.extraMonthlyUsd)}/mo
            </strong>
          </div>
          <div className="capacity-row highlight">
            <span>With Meterline capacity</span>
            <strong>
              {formatUsd(totals.meterline.withMeterlineMonthlyUsd)}/mo,
              save {formatUsd(totals.meterline.withMeterlineMonthlySavingsUsd)}
              /mo
            </strong>
          </div>
        </div>
      </section>
    ) : null;

  const showShare = !isSample && slug;

  return (
    <div className={variant === "private" ? "results-wrap" : "results-wrap"}>
      {isSample ? (
        <div className="sample-banner">
          <span>
            This is a worked example with made-up volumes. Every price and
            calculation is live from the engine.
          </span>
          <Link href="/#audit">Run it on your workload</Link>
        </div>
      ) : null}

      <div className="report-header">
        <div className="report-head-main">
          <p className="report-label">
            {variant === "private"
              ? "Your LLM spend audit"
              : variant === "sample"
                ? "Specimen audit, demo workload"
                : "Shared LLM cost audit"}
          </p>
          <Heading>{headingText}</Heading>
          <p className="report-sub">
            Prices checked 21 Dec 2026, {report.lineCount} workload{" "}
            {report.lineCount === 1 ? "line" : "lines"}, deterministic engine
            {isSample ? ", no account attached" : ""}
          </p>
        </div>
        <div className="report-head-side">
          <div
            className={`audit-seal${isGap ? " gap" : ""}`}
            role="img"
            aria-label={`Audit seal: ${sealValue} ${sealLabel}, prices checked 21 Dec 2026`}
          >
            <span className="audit-seal-value">{sealValue}</span>
            <span className="audit-seal-label">{sealLabel}</span>
            <span className="audit-seal-date">checked 21 Dec</span>
          </div>
          <div className="report-actions">
            {showShare ? (
              <div className="share-box">
                <span className="share-url" title="Copies the full public URL">
                  {publicPath}
                </span>
                <button
                  type="button"
                  className="copy-btn"
                  onClick={copyLink}
                  title="Copy the public report URL"
                >
                  {copied ? (
                    <CheckIcon width={14} height={14} />
                  ) : (
                    <CopyIcon width={14} height={14} />
                  )}
                  {copied ? "Copied" : "Copy link"}
                </button>
              </div>
            ) : null}
            {onEdit ? (
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={onEdit}
              >
                Edit workload
              </button>
            ) : null}
          </div>
        </div>
      </div>
      {copiedError ? (
        <p className="report-sub" role="status">
          Clipboard access was blocked — select the link above to copy it.
        </p>
      ) : null}

      <ResultsReport report={report} callout={meterlineCallout} />

      {!isSample && slug ? (
        <LeadForm slug={slug} bucket={bucket} callRequested={callRequested} />
      ) : (
        <div className="sample-banner" style={{ marginTop: 26, marginBottom: 0 }}>
          <span>Want this for your own stack? It takes about a minute.</span>
          <Link href="/#audit">Open the free audit</Link>
        </div>
      )}
    </div>
  );
}
