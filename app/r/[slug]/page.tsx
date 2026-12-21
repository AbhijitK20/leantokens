import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResultsView } from "@/components/ResultsView";
import { getReportBySlug } from "@/lib/db";
import { formatUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const report = await getReportBySlug(slug);
  if (!report) {
    return { title: "Report not found — LeanTokens" };
  }
  const annual = report.totals.annualSavingsUsd;
  const title =
    annual > 0
      ? `An LLM stack that can save ${formatUsd(annual, {
          cents: false,
        })}/year — LeanTokens`
      : "An already-lean LLM stack — LeanTokens";
  const description =
    annual > 0
      ? `This LLM workload spends ${formatUsd(
          report.totals.currentMonthlyUsd,
          { cents: false },
        )}/month at list price and can run for ${formatUsd(
          report.totals.optimizedMonthlyUsd,
          { cents: false },
        )}/month after model, caching, batch and routing levers. No email or company is shown.`
      : `This LLM workload is already within $50/month of the practical floor for its stated quality bar. See the line-by-line audit.`;
  const path = `/r/${slug}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      type: "website",
      url: path,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function ReportPage({ params }: PageProps) {
  const { slug } = await params;
  const report = await getReportBySlug(slug);
  if (!report) notFound();

  return (
    <div className="public-page">
      <div className="container container-narrow">
        <div className="public-topbar">
          <p>
            Shared LLM cost audit. This public link shows models, volumes and
            savings; it never shows who submitted it.
          </p>
          <Link className="btn btn-ink btn-small" href="/#audit">
            Audit your own stack
          </Link>
        </div>
        <div className="public-shell">
          <ResultsView report={report} slug={slug} variant="public" />
        </div>
      </div>
    </div>
  );
}
