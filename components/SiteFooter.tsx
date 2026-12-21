import Link from "next/link";
import { BrandMark } from "./SiteHeader";
import { GITHUB_REPO_URL, PRICING_CHECKED_LABEL } from "@/lib/constants";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link href="/" className="footer-brand">
              <BrandMark />
              <span>LeanTokens</span>
            </Link>
            <p>
              A free LLM spend audit from Meterline. Every price traces to a
              provider&apos;s official pricing page; every calculation is
              deterministic code, not an LLM guess.
            </p>
          </div>
          <nav className="footer-links" aria-label="Footer">
            <Link href="/#audit">Run an audit</Link>
            <Link href="/sample">Sample report</Link>
            <Link href="/#method">Levers &amp; assumptions</Link>
            <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
              Source on GitHub
            </a>
            <a href="/api/health">Health check</a>
          </nav>
        </div>
        <div className="footer-meta">
          <span>List prices checked {PRICING_CHECKED_LABEL}.</span>
          <span>
            Built for Meterline&apos;s LLM Cost Optimizer brief. No login, no
            resale of your data.
          </span>
        </div>
      </div>
    </footer>
  );
}
