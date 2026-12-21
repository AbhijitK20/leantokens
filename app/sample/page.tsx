import type { Metadata } from "next";
import Link from "next/link";
import { ResultsView } from "@/components/ResultsView";
import { runAudit } from "@/lib/engine";
import { DEMO_LINES } from "@/lib/sample";

export const metadata: Metadata = {
  title: { absolute: "Sample audit — LeanTokens" },
  description:
    "A worked LLM cost audit for a support bot on GPT-6.3 Astra and a nightly tagging job on GPT-6.2 Sol. Real prices, live deterministic math.",
  alternates: { canonical: "/sample" },
};

export default function SamplePage() {
  const report = runAudit(DEMO_LINES, {
    now: new Date("2026-12-21T08:00:00.000Z"),
  });
  return (
    <div className="public-page">
      <div className="container container-narrow">
        <div className="public-topbar">
          <p>
            A worked example with made-up volumes and real list prices. No
            account, no email.
          </p>
          <Link className="btn btn-ink btn-small" href="/#audit">
            Audit your own stack
          </Link>
        </div>
        <div className="public-shell">
          <ResultsView report={report} slug={null} variant="sample" />
        </div>
      </div>
    </div>
  );
}
