import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="not-found">
        <div className="container container-narrow">
          <p className="report-kicker">404</p>
          <h1>That report link is not here.</h1>
          <p>
            It may have been mistyped or removed. You can run a fresh audit in
            about a minute, or look at the sample report.
          </p>
          <div
            style={{
              display: "flex",
              gap: 12,
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <Link className="btn btn-accent" href="/#audit">
              Audit my LLM spend
            </Link>
            <Link className="btn btn-ghost" href="/sample">
              See a sample
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
