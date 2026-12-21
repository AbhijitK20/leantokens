import { ImageResponse } from "next/og";
import { getReportBySlug } from "@/lib/db";
import { formatUsd } from "@/lib/format";

export const alt = "LeanTokens LLM cost audit summary";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ReportOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const report = await getReportBySlug(slug);
  const annual = report?.totals.annualSavingsUsd ?? 0;
  const current = report?.totals.currentMonthlyUsd ?? 0;
  const optimized = report?.totals.optimizedMonthlyUsd ?? 0;
  const lines = report?.lineCount ?? 0;
  const hasSavings = annual > 0;

  const headline = hasSavings
    ? `${formatUsd(annual, { cents: false })}/yr`
    : "Already lean";

  const subline = report
    ? `${formatUsd(current, { cents: false })}/mo today  →  ${formatUsd(
        optimized,
        { cents: false },
      )}/mo optimised  ·  ${lines} workload ${lines === 1 ? "line" : "lines"}`
    : "LLM cost audit";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0d1e18",
          color: "#f3f5ef",
          padding: "64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 26,
            color: "#c8d7cd",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 10,
                backgroundColor: "#c8f15a",
                border: "3px solid #f3f5ef",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#10211b",
                fontWeight: 800,
                fontSize: 25,
              }}
            >
              L
            </div>
            <div style={{ display: "flex", fontSize: 30, fontWeight: 700 }}>
              LeanTokens
            </div>
          </div>
          <div style={{ display: "flex", fontFamily: "monospace", fontSize: 20 }}>
            List prices · 21 Dec 2026
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: 26,
              color: "#c8f15a",
              fontFamily: "monospace",
            }}
          >
            {hasSavings
              ? "Potential LLM savings this report found"
              : "LLM spend audit"}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 12,
              fontSize: 122,
              fontWeight: 800,
              letterSpacing: "-5px",
              lineHeight: 1,
              color: hasSavings ? "#fff7e8" : "#c8f15a",
            }}
          >
            {headline}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 22,
              fontSize: 30,
              color: "#b9c9bf",
            }}
          >
            {subline}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            borderTop: "1px dashed rgba(237,244,235,0.35)",
            paddingTop: 26,
            fontSize: 23,
            color: "#a9bdb1",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", color: "#f3f5ef", fontWeight: 600 }}>
              Free LLM cost audit by Meterline
            </div>
            <div style={{ display: "flex", marginTop: 5 }}>
              Models · caching · batch · routing · capacity
            </div>
          </div>
          <div style={{ display: "flex", fontFamily: "monospace", fontSize: 19 }}>
            deterministic engine · 17 models
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
