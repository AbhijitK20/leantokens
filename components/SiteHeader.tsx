import Link from "next/link";
import { GITHUB_REPO_URL } from "@/lib/constants";

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label="LeanTokens home">
          <BrandMark />
          <span>LeanTokens</span>
        </Link>
        <nav className="header-nav" aria-label="Primary">
          <Link href="/#audit">The audit</Link>
          <Link href="/#how">How it works</Link>
          <Link href="/#method">Method</Link>
          <Link href="/sample">Sample report</Link>
        </nav>
        <div className="header-actions">
          <a
            className="header-github"
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
          <Link className="btn btn-small btn-ink" href="/#audit">
            Audit my bill
          </Link>
        </div>
      </div>
    </header>
  );
}
