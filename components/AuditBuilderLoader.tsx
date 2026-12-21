"use client";

import dynamic from "next/dynamic";

/**
 * The builder (form state, results, charts, lead form) is below the fold and
 * its JS is only needed after hydration. Loading it as a client-only dynamic
 * chunk keeps the initial landing-page JavaScript small for mobile Lighthouse.
 */
const AuditBuilder = dynamic(
  () => import("./AuditBuilder").then((module) => module.AuditBuilder),
  {
    ssr: false,
    loading: () => (
      <div
        className="builder-shell"
        aria-busy="true"
        style={{ minHeight: 360, padding: 28 }}
      >
        <p className="manual-hint" role="status">
          Loading the audit form…
        </p>
      </div>
    ),
  },
);

export function AuditBuilderLoader() {
  return <AuditBuilder />;
}
