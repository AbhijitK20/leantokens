# LeanTokens

**Find the fat in your LLM bill.** LeanTokens is a free LLM cost audit for engineering leads and founders at small SaaS teams who pay real money for LLM APIs but have never worked out which cheaper models would do the same job. Describe the workload in plain English (or fill it in manually); get a cited, line-by-line audit of current spend, the cheapest models that still clear your quality bar, prompt-caching, batch and routing savings, and a shareable public report — with no login and no cost math done by an LLM.

[Live app](https://leantokens-indol.vercel.app/) · [Sample audit](https://leantokens-indol.vercel.app/sample) · [Source](https://github.com/AbhijitK20/leantokens) · [Demo video](https://leantokens-indol.vercel.app/demo.mp4)

## Screenshots

**Home — the proposition and a live specimen audit (real engine output).**

![LeanTokens home page](docs/screenshots/01-home.png)

**Plain-English intake turned into editable lines; every AI-inferred field is marked, and nothing is priced until Calculate.**

![Review inferred fields](docs/screenshots/02-review-inferred.png)

**High-savings result: headline numbers, lever chart, honest per-line breakdown and Meterline capacity callout.**

![Audit results](docs/screenshots/03-results.png)

**Lead form after results: optional company, role and spend band; capacity review request is explicit.**

![Lead capture form](docs/screenshots/04-lead-form.png)

**Public share page `/r/NjuKJjPT4V` — no email or company in the payload, dynamic OG card, share CTA.**

![Public report](docs/screenshots/05-public-report.png)

**Mobile public report at 390 px.**

![Mobile public report](docs/screenshots/06-public-mobile.png)

**Demo video (silent screen walkthrough of the deployed app):** [https://leantokens-indol.vercel.app/demo.mp4](https://leantokens-indol.vercel.app/demo.mp4) · local copy `public/demo.mp4`

**Lighthouse mobile on the deployed home page (2026-12-21):** Performance **96**, Accessibility **100**, Best Practices **100**, SEO **100**; LCP 1.9 s, TBT 30 ms, CLS 0. Summary saved in [`docs/lighthouse-mobile-home.json`](docs/lighthouse-mobile-home.json). The audit builder below the fold is a client-only dynamic chunk and Zod schemas stay server-side, so the landing page hydrates quickly.

## Quick start (local)

Prerequisites: Node.js ≥ 22 (tested on 24.18), npm 11.

```bash
npm ci
cp .env.example .env.local   # or create .env.local with the variables below
npm run dev                  # http://localhost:3000
```

Everything works without any API keys or database locally: missing `GEMINI_API_KEY` makes the intake return a clear "use the manual form" fallback, and missing `DATABASE_URL` switches to an in-memory store good for demos/tests only (data resets on restart). For the full production path use a Neon database and both keys.

Run the checks:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

### Environment variables

| Variable | Required in production | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon Postgres pooled connection string. Tables (`reports`, `leads`, `llm_spend`, `rate_limits`) are created lazily on first use. Also add `DATABASE_URL_UNPOOLED` if you run migrations manually later. |
| `GEMINI_API_KEY` | For AI intake | Google AI Studio key for `gemini-3.5-flash-lite`. Without it the manual form still works. |
| `RESEND_API_KEY` | For email | Send-only Resend key. Without it leads are stored and the UI says the email wasn't sent. |
| `RESEND_FROM` | Recommended | Verified sender, e.g. `LeanTokens <reports@abhi2.me>`. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical origin used for metadata/OG URLs, e.g. `https://leantokens-indol.vercel.app`. |
| `DAILY_LLM_BUDGET_USD` | No (default 5) | Hard daily LLM reservation cap. Values above 5 are clamped to 5 to honour the brief. |
| `RATE_LIMIT_SALT` | Recommended | Random salt for hashing client IPs before storing rate-limit buckets. |
| `GEMINI_MODEL` | No | Override the intake model id (default `gemini-3.5-flash-lite`). |

### Deploy

The production deployment is on Vercel at **<https://leantokens-indol.vercel.app/>** with Neon Postgres from the Vercel Marketplace and Resend for transactional email.

```bash
npm i -g vercel
vercel link --project leantokens
vercel storage connect neon-red-chair --project leantokens   # or any Neon store
vercel env add GEMINI_API_KEY production
vercel env add RESEND_API_KEY production
vercel env add RESEND_FROM production
vercel env add NEXT_PUBLIC_SITE_URL production
vercel env add RATE_LIMIT_SALT production
vercel deploy --prod
```

You can also run `npm run build && npm start` on any Node host with Postgres; nothing depends on Vercel-specific APIs (Neon's serverless HTTP driver works from any Node/edge runtime). GitHub Actions runs lint, type-check, tests and build on every push to `main` (`.github/workflows/ci.yml`).

## What's implemented (mapped to the brief)

1. **Workload input** — multi-line editor; 17 models across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek and open-weight models on Groq), each provider with flagship / mid-tier / smallest models (DeepSeek publishes two tiers; both included, third not invented). Collects provider+model, requests/month, avg input/output tokens, task type (chat, classification/extraction, summarisation, code, RAG/Q&A, agentic), quality requirement, cacheable prefix share and batchable share. Draft persists across reloads via `localStorage`.
2. **Plain-English intake** — Gemini 3.5 Flash-Lite with `responseSchema` JSON output + Zod validation. Extracted lines are shown for editing, every AI-filled/defaulted field is marked "Inferred", and no cost is calculated until the visitor presses Calculate. Failure/timeout/invalid schema/budget hit all fall back to the manual form with a clear message; manual mode is identical with AI off. Full prompt in [PROMPTS.md](PROMPTS.md).
3. **Deterministic cost engine** — list-price current cost; cheapest eligible model per task tier; prompt caching using each model's real cache-read price; batch pricing on the batchable share after caching; routing the easy share to a small model priced with its own cache/batch rules; Meterline flat 20% on top of the remaining optimised bill shown separately. Sequential order, no double counting (tested invariant), per-line reasons, top-three options. Sources in [PRICING_SOURCES.md](PRICING_SOURCES.md), tiers in [MODEL_TIERS.md](MODEL_TIERS.md).
4. **Results** — big current / optimised / annual-savings numbers; per-line current → recommended → savings + one-sentence reason; top three options per line; lever contribution chart (stacked bar + bars + accessible table); >$1,000/month surfaces Meterline capacity callout; <$50/month or already-efficient says so honestly, offers price-drop alert; negative savings shows upgrade cost instead of invented savings.
5. **Leads, storage, protection** — Neon Postgres tables for reports, leads, rate limits and LLM spend; Resend email with report link; IP rate limits (intake 6/10 min, audit 60/10 min, leads 10/h), max input lengths, honeypot field, hard `$5/day` LLM cap enforced by atomic `$0.01` reservations before Gemini is called. Cap-hit behavior: 503 `budget_exhausted`, manual form continues, no Gemini request.
6. **Shareable URL + OG** — every audit gets a 10-char slug at `/r/<slug>`; public payload excludes email/company (stored in a separate `leads` table); dynamic `next/og` 1200×630 image with annual savings and X/Twitter summary-large-image metadata; copy-link control.

## Decisions (five trade-offs and why)

1. **Static cited price catalog + pure deterministic engine, not live scraping or LLM math.** Trust is the product: the same inputs must always give the same cents, and an LLM must never invent a price or a recommendation. I hand-checked each number on official pricing pages on 21 Dec 2026 and exposed `pricingCheckedAt` everywhere. Trade-off: prices can go stale between checks; mitigated by a visible checked date, a price-alert lead intent, a documented update checklist, and storing full report snapshots so old links never change.
2. **Sequential lever waterfall with routing priced after cache/batch, instead of an unconstrained optimizer.** Real discounts interact; caching a model you replaced is not savings. I apply swap → caching on the chosen model → batch on the post-cache bill → routing only on the remaining easy slice, and price the routed small model with its own cache/batch behavior. The invariant `downgrade + caching + batch + routing = current − optimized` is enforced by tests. Trade-off: easy shares are assumptions (e.g. 25% chat, 70% classification) rather than measured traffic; they are stated on every report and centralised in one table.
3. **Meterline's 20% capacity discount shown outside the self-serve optimised bill.** Including it in the headline would inflate "savings" with a number only available if the visitor talks to sales, and would muddy the lever chart. Keeping it separate preserves honest unit economics; the callout appears only above $1,000/month and shows exactly how the extra 20% computes. Trade-off: headline optimised spend looks slightly less dramatic than a combined number.
4. **Gemini 3.5 Flash-Lite structured output with zero retries and a hard $5/day reservation.** The brief asks for bounded cost and a working manual path, not maximal extraction accuracy. One cheap model, 1,200-char input cap, 1,400 output tokens, 9 s timeout, schema + Zod validation, no retry; any failure returns a typed fallback and the manual form continues. $0.01 worst-case reservation per call means at most 500 calls/day. Trade-off: occasional fallbacks on provider hiccups and no free-form long documents; acceptable because manual mode is complete and the LLM never touches pricing.
5. **A single Next.js 16 TypeScript app on Vercel with Neon and Resend REST.** One deploy serves the landing page, interactive builder, API routes, public report pages and dynamic OG images; server routes keep all secrets out of the client bundle; Neon's HTTP driver avoids serverless pooling issues; Resend is a single `fetch`. Trade-off: heavier than static HTML and serverless cold starts; local dev without `DATABASE_URL` uses an in-memory fallback that is not durable (documented), and I disabled Next 16's template `cacheComponents` flag because explicit dynamic routes are simpler and safer for DB reads. For 10,000 reports/day the next moves are CDN caching for immutable reports/OG images, Redis for limits/budget, queued email, and partitioned report storage — detailed in [ARCHITECTURE.md](ARCHITECTURE.md).

## Project structure

```text
app/
  page.tsx                      landing + builder section + method/FAQ
  sample/page.tsx               worked example using the real engine
  r/[slug]/page.tsx             public report (dynamic metadata, no lead data)
  r/[slug]/opengraph-image.tsx  dynamic 1200×630 share card
  api/intake/route.ts           bounded Gemini extraction (rate limit + budget)
  api/audit/route.ts            deterministic audit + save to Neon
  api/leads/route.ts            lead capture + Resend email
  api/health/route.ts           health + database mode + cap
  globals.css                   design system (Tailwind 4 + custom CSS)
components/
  AuditBuilder.tsx              client draft, tabs, review/edit lines, calculate
  ResultsView.tsx / ResultsReport.tsx / LeverChart.tsx
  LeadForm.tsx                  report / capacity-call / price-alert intents
  SiteHeader.tsx / SiteFooter.tsx / Icons.tsx
lib/
  models.ts                     cited 17-model catalog + per-task tiers
  engine.ts                     deterministic cost engine
  validation.ts                 Zod schemas + intake JSON parsing
  prompts.ts / intake.ts        full prompt, schema, Gemini call + fallbacks
  db.ts / rate-limit.ts         Neon + in-memory fallback, budget, limits
  email.ts / format.ts / sample.ts / types.ts / constants.ts
tests/                          35 Vitest tests (see TESTS.md)
docs/screenshots/               README screenshots
```

## Tests and CI

`npm test` → **35 passing tests** across four files: 13 cost-engine (including the no-double-count invariant and capacity separation), 11 schema validation (including rejected LLM output shapes), 6 Gemini request/failure handling, 5 storage/budget/rate-limit. Full test-by-test list in [TESTS.md](TESTS.md). Latest CI config: `.github/workflows/ci.yml` runs install → lint → typecheck → test → build on every push to `main`.

## Required documentation index

- [ARCHITECTURE.md](ARCHITECTURE.md) — diagram, data flow, stack rationale, LLM bounds, scaling to 10k/day, operations
- [BUILD_LOG.md](BUILD_LOG.md) — dated log (Day 1 populated honestly; later days not invented)
- [RETRO.md](RETRO.md) — five questions answered
- [TESTS.md](TESTS.md) — every automated test and how to run it
- [PRICING_SOURCES.md](PRICING_SOURCES.md) — every price with official URL and checked date
- [MODEL_TIERS.md](MODEL_TIERS.md) — per-task quality tiers with sources and judgment notes
- [PROMPTS.md](PROMPTS.md) — full system prompt, schema, request bounds and what failed
- [GTM.md](GTM.md) — target user, moment, communities, first-100 plan, Meterline-only channel, week-1 targets
- [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md) — customer value, CAC by channel, funnel math, $1M ARR conditions
- [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md) — **template only; real conversations must be recorded before submitting**
- [LANDING_COPY.md](LANDING_COPY.md) — hero, CTA, mocked social proof (labelled), 5-question FAQ
- [METRICS.md](METRICS.md) — North Star, inputs, instrumentation, direction-change number

## Honest submission status

What is complete and verified: all six MVP features, live deployment with Neon + Resend + Gemini, 35 tests, green lint/typecheck/build, cited pricing, model tiers, architecture and GTM/unit-economics/metrics docs, dynamic OG and public reports, mobile overflow fixed.

What is **not** complete yet and must not be faked before submitting:

1. **`CUSTOMER_CONVERSATIONS.md`** requires three real 10–15 minute conversations with people who pay for LLM APIs. It contains a discussion guide and template, not invented quotes.
2. **Git history / build log discipline** requires commits on at least five distinct calendar days within the six-day window and one honest BUILD_LOG entry per day. The repository currently contains real work from one day (2026-12-21). Continue on later days, commit real changes, and fill each day's entry honestly — never backdate commits or pad hours.
3. Lighthouse mobile on the deployed home page passes comfortably (Perf 96 / A11y 100 / BP 100). If later edits touch CSS or client JS, re-run Lighthouse before submitting.

## License / ownership

Written for the Credex Web Development Intern Round 1 assignment (Meterline is a fictional company). The code is original and owned by Abhijit Kapure. No secrets are committed; `.env*` and `.vercel` are git-ignored.
