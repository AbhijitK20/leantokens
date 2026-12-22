import type { Metadata } from "next";
import Link from "next/link";
import { AuditBuilderLoader } from "@/components/AuditBuilderLoader";
import { formatNumber, formatPercent, formatUsd } from "@/lib/format";
import { runAudit } from "@/lib/engine";
import { DEMO_LINES } from "@/lib/sample";
import { GITHUB_REPO_URL } from "@/lib/constants";

export const metadata: Metadata = {
  title: "LeanTokens — Find the fat in your LLM bill",
  description:
    "Describe your LLM workload in plain English and get a deterministic, line-by-line cost audit: cheaper models, prompt caching, batch pricing, routing and Meterline capacity. Free, no login.",
};

const SAMPLE_REPORT = runAudit(DEMO_LINES, {
  now: new Date("2026-12-21T08:00:00.000Z"),
});

export default function HomePage() {
  const { totals } = SAMPLE_REPORT;
  const levers = [
    {
      label: "Swap",
      value: totals.levers.downgradeUsd,
      className: "specimen-fill",
    },
    {
      label: "Cache",
      value: totals.levers.cachingUsd,
      className: "specimen-fill teal",
    },
    {
      label: "Batch",
      value: totals.levers.batchUsd,
      className: "specimen-fill cobalt",
    },
    {
      label: "Route",
      value: totals.levers.routingUsd,
      className: "specimen-fill gold",
    },
  ];
  const maxLever = Math.max(...levers.map((lever) => lever.value), 1);

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>
              Find the fat in your <span className="marker">LLM bill.</span>
            </h1>
            <p className="hero-sub">
              Describe your workload in plain English. Get a line-by-line cost
              audit with cheaper models, caching, batch and routing — in about a
              minute.
            </p>
            <div className="hero-actions">
              <a className="btn btn-accent" href="#audit">
                Audit my LLM spend
              </a>
              <Link className="btn btn-ghost" href="/sample">
                See a sample audit
              </Link>
            </div>
            <ul className="hero-points">
              <li>No login. We ask for email only after you see the numbers.</li>
              <li>
                Every price cites an official provider page, checked 21 Dec
                2026.
              </li>
              <li>
                An LLM reads your prose; deterministic code does every cent of
                the math.
              </li>
            </ul>
          </div>

          <div className="hero-visual">
            <div className="specimen-wrap">
              <div className="specimen-shadow" aria-hidden="true" />
              <div className="specimen" aria-label="Sample audit summary">
                <div className="specimen-top">
                  <span>Specimen audit / {SAMPLE_REPORT.lineCount} lines</span>
                  <span>List prices checked 21 Dec 2026</span>
                </div>
                <p className="specimen-title">
                  A support bot and a nightly tagger, priced honestly.
                </p>
                <div className="specimen-numbers">
                  <div>
                    <div className="specimen-stat-label">Current / month</div>
                    <div className="specimen-stat-value">
                      {formatUsd(totals.currentMonthlyUsd, { cents: false })}
                    </div>
                  </div>
                  <div>
                    <div className="specimen-stat-label">
                      Optimised / month
                    </div>
                    <div className="specimen-stat-value accent">
                      {formatUsd(totals.optimizedMonthlyUsd, { cents: false })}
                    </div>
                  </div>
                </div>
                <div className="specimen-bars">
                  {levers.map((lever, index) => (
                    <div className="specimen-bar-row" key={lever.label}>
                      <span>{lever.label}</span>
                      <span className="specimen-track">
                        <span
                          className={lever.className}
                          style={{
                            width: `${Math.max(
                              2,
                              (lever.value / maxLever) * 100,
                            )}%`,
                            display: "block",
                            animationDelay: `${140 + index * 95}ms`,
                          }}
                        />
                      </span>
                      <span>
                        {formatUsd(lever.value, { cents: false })}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="specimen-foot">
                  <div>
                    <div className="specimen-stat-label">
                      Potential yearly saving
                    </div>
                    <div
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 20,
                        color: "var(--lime)",
                      }}
                    >
                      {formatUsd(totals.annualSavingsUsd, { cents: false })}
                    </div>
                  </div>
                  <Link href="/sample">Open the sample audit</Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        <ul className="container trust-strip" aria-label="Facts about this tool">
          <li>17 models across 6 providers</li>
          <li>{formatNumber(4)} levers, counted once each</li>
          <li>No AI in the arithmetic</li>
          <li>AI intake capped at $5/day</li>
        </ul>
      </section>

      <section className="section" id="how">
        <div className="container">
          <div className="section-head">
            <h2>From a sentence to a line-item audit.</h2>
            <p>
              Most teams pick one model at launch and never revisit it. LeanTokens
              looks at the actual work each line does, finds the cheapest model
              that still clears your quality bar, then stacks the pricing levers
              that apply on top.
            </p>
          </div>
          <div className="steps">
            <div className="step">
              <span className="step-tag">Say it plainly</span>
              <div className="step-exhibit" aria-hidden="true">
                <p className="exhibit-quote">
                  “Support bot on GPT-4-class models, 40k chats a month, plus
                  nightly tagging.”
                </p>
                <span className="exhibit-connector" />
                <div className="exhibit-parse">
                  <span className="exhibit-name">Support assistant</span>
                  <span className="exhibit-chip">Chat</span>
                  <span className="exhibit-chip inferred">Inferred</span>
                </div>
                <p className="exhibit-note">
                  Lines are editable before pricing
                </p>
              </div>
              <h3>Describe the work, not the tokens.</h3>
              <p>
                “A support bot on GPT-4-class models, about 40k chats a month,
                plus a nightly job that tags 200k tickets.” The intake AI turns
                that into editable workload lines and marks everything it
                inferred. Nothing is priced until you review it.
              </p>
              <p className="step-note">
                Prefer no AI? Switch to the manual form; the engine is identical.
              </p>
            </div>
            <div className="step">
              <span className="step-tag">Let code do the math</span>
              <div className="step-exhibit lever-exhibit" aria-hidden="true">
                {levers.map((lever, index) => (
                  <div className="mini-lever" key={lever.label}>
                    <span>{lever.label}</span>
                    <span className="mini-lever-track">
                      <span
                        className={lever.className}
                        style={{
                          width: `${Math.max(4, (lever.value / maxLever) * 100)}%`,
                          display: "block",
                          animationDelay: `${160 + index * 80}ms`,
                        }}
                      />
                    </span>
                    <span>{formatUsd(lever.value, { cents: false })}</span>
                  </div>
                ))}
                <p className="exhibit-note">
                  Sample workload, each lever counted once
                </p>
              </div>
              <h3>Compare 17 models against your quality bar.</h3>
              <p>
                A deterministic engine computes current spend, the cheapest
                eligible replacement, cache-read savings on the repeated prefix,
                batch discounts on work that can wait, and routing for easy
                requests. Every price traces to an official page.
              </p>
              <p className="step-note">
                Model downgrade, caching, batch, routing — applied in order, never
                double-counted.
              </p>
            </div>
            <div className="step">
              <span className="step-tag">Make it stick</span>
              <div className="step-exhibit share-exhibit" aria-hidden="true">
                <div className="share-exhibit-top">
                  <span className="share-pill">/r/your-audit</span>
                  <span className="share-saving">
                    {formatPercent(Math.max(0, totals.savingsRate))} of bill
                  </span>
                </div>
                <div className="share-bill-row">
                  <span>Today</span>
                  <span className="share-meter">
                    <span className="share-meter-fill now" />
                  </span>
                </div>
                <div className="share-bill-row">
                  <span>After levers</span>
                  <span className="share-meter">
                    <span
                      className="share-meter-fill after"
                      style={{
                        width: `${Math.max(
                          6,
                          Math.min(
                            100,
                            totals.currentMonthlyUsd > 0
                              ? (totals.optimizedMonthlyUsd /
                                  totals.currentMonthlyUsd) *
                                  100
                              : 100,
                          ),
                        )}%`,
                      }}
                    />
                  </span>
                </div>
                <p className="exhibit-note">
                  Public snapshot, no email on the page
                </p>
              </div>
              <h3>Share the number or cut a Meterline deal.</h3>
              <p>
                Every audit gets a clean public URL with a dynamic preview image.
                Above $1,000/month in savings, Meterline&apos;s committed
                capacity can take another flat 20% off what remains. Under $50,
                we say so and offer a price-drop alert instead.
              </p>
              <p className="step-note">
                Email is captured only after the results are on screen.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="audit" style={{ paddingTop: 0, borderTop: 0 }}>
        <div className="audit-section" style={{ marginInline: 0 }}>
          <div className="container">
            <div className="audit-intro">
              <h2>Run your audit.</h2>
              <p>
                Start with plain English or skip AI entirely. You&apos;ll see the
                extracted lines before a single number is calculated, and the
                result gets a shareable public link.
              </p>
            </div>
            <AuditBuilderLoader />
          </div>
        </div>
      </section>

      <section className="honesty-band" aria-label="Our honesty policy">
        <div className="container">
          <h2>If your bill is already lean, we&apos;ll tell you that too.</h2>
          <p>
            A lead-gen tool that invents savings gets shared once and then
            ignored. Under $50/month of realistic savings, LeanTokens says so,
            shows the math, and offers a price-drop alert instead of a sales
            call.
          </p>
        </div>
      </section>

      <section className="section" id="method">
        <div className="container">
          <div className="section-head">
            <h2>The order is the whole argument.</h2>
            <p>
              Discounts overlap in real life. If you cache a prefix on a model
              you already replaced, there is no saving. So the engine starts at
              the current bill and applies each lever once, to what is actually
              left.
            </p>
          </div>
          <div className="method-grid">
            <div className="method-copy">
              <p>
                Model choice comes first: everything else is a percentage on top
                of the model that serves the request. Caching then discounts the
                repeated prefix at that model&apos;s own cache-read rate. Batch
                pricing applies to the batchable share after caching, because
                the providers that support both stack the discounts. Routing last
                moves only the easy slice of the remaining traffic to a small
                model, priced with its own cache and batch rules.
              </p>
              <p>
                Meterline&apos;s committed capacity is shown separately: a flat
                20% off the remaining optimised bill. It never inflates the
                self-serve savings total. Prices are list prices in USD, checked
                21 Dec 2026; assumptions such as batch share and easy-request
                shares are visible on every report.
              </p>
              <div className="method-links">
                <a
                  href={`${GITHUB_REPO_URL}/blob/main/PRICING_SOURCES.md`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Pricing sources
                </a>
                <a
                  href={`${GITHUB_REPO_URL}/blob/main/MODEL_TIERS.md`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Quality tiers by task
                </a>
                <a
                  href={`${GITHUB_REPO_URL}/blob/main/ARCHITECTURE.md`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Architecture
                </a>
              </div>
            </div>
            <div className="ledger" aria-label="Lever order ledger">
              <div className="ledger-head">
                <span>How the bill is rewritten</span>
                <span>applied once, in this order</span>
              </div>
              <div className="ledger-row">
                <span className="ledger-num">1</span>
                <div>
                  <span className="ledger-step-title">Swap the model</span>
                  <p>
                    Cheapest catalog model whose task-specific tier clears your
                    bar; current model stays if it already wins.
                  </p>
                </div>
                <span className="ledger-amount">before levers</span>
              </div>
              <div className="ledger-row">
                <span className="ledger-num">2</span>
                <div>
                  <span className="ledger-step-title">Cache the repeated prefix</span>
                  <p>
                    Cacheable share of input × (input price − cache-read price)
                    at the chosen model.
                  </p>
                </div>
                <span className="ledger-amount">after swap</span>
              </div>
              <div className="ledger-row">
                <span className="ledger-num">3</span>
                <div>
                  <span className="ledger-step-title">Batch what can wait</span>
                  <p>
                    Provider batch discount on the batchable share of whatever
                    remains after caching.
                  </p>
                </div>
                <span className="ledger-amount">after cache</span>
              </div>
              <div className="ledger-row">
                <span className="ledger-num">4</span>
                <div>
                  <span className="ledger-step-title">Route the easy slice</span>
                  <p>
                    A stated share of simple requests moves to the cheapest small
                    model; the hard rest stays on the recommended model.
                  </p>
                </div>
                <span className="ledger-amount">after batch</span>
              </div>
              <div className="ledger-foot">
                Then Meterline committed capacity: flat 20% off the remaining
                optimised bill, shown separately.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="container container-narrow">
          <div className="section-head" style={{ gridTemplateColumns: "1fr" }}>
            <h2>Questions people ask before sharing their bill.</h2>
          </div>
          <div className="faq-list">
            <details className="faq-item">
              <summary>Is my data stored?</summary>
              <p>
                Your workload lines and the resulting report are stored so the
                public link works. Email, company, role and spend band live in a
                separate leads table and are never rendered on the public page.
                The AI intake sends only the text you type in the description box
                to Google Gemini, validated against a schema; no cost math is sent
                to an LLM. Ask us to delete a lead at any time.
              </p>
            </details>
            <details className="faq-item">
              <summary>How accurate is this?</summary>
              <p>
                The arithmetic is deterministic and every price traces to an
                official provider page checked 21 Dec 2026. It is still an
                estimate: real bills depend on tokenizer differences, retries,
                cache hit rate, peak vs off-peak timing, minimum commit sizes and
                provider-specific rounding. Treat the result as a defensible
                lower-bound brief, not an invoice.
              </p>
            </details>
            <details className="faq-item">
              <summary>Does the AI choose my cheaper model?</summary>
              <p>
                No. The LLM only parses plain-English text into workload lines,
                and it never calculates costs or picks replacements. Model tiers
                are static data in the repo with benchmark and provider citations;
                the selection logic is deterministic code you can read and test.
              </p>
            </details>
            <details className="faq-item">
              <summary>What if my bill is already small or efficient?</summary>
              <p>
                Under $50/month of potential savings, the report says so plainly
                and offers a price-drop alert instead of a Meterline call. If your
                quality bar costs more than you currently pay, we show the gap
                instead of inventing savings.
              </p>
            </details>
            <details className="faq-item">
              <summary>Which providers and levers are covered?</summary>
              <p>
                OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek and
                open-weight models on Groq. The engine checks model downgrade,
                prompt caching, batch pricing, routing easy requests and
                Meterline&apos;s flat 20% committed-capacity discount. Groq has
                no public cache or batch price, so it gets the setup it actually
                supports.
              </p>
            </details>
          </div>
        </div>
      </section>
    </>
  );
}
