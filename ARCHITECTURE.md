# LeanTokens architecture

LeanTokens is a single Next.js 16 (App Router) TypeScript app deployed on Vercel. It uses Tailwind CSS 4 for utility primitives plus a small design system in `app/globals.css`; Neon Postgres for reports, leads, rate limits and LLM spend reservations; Google Gemini 3.5 Flash-Lite for the single plain-English extraction step; and Resend for one transactional email per lead.

## System diagram

```mermaid
flowchart TD
    A[Visitor browser<br/>AuditBuilder client component] -->|localStorage draft| A
    A -->|POST /api/intake text <= 1200 chars| B[Intake route]
    B --> C{IP rate limit<br/>6 / 10 min in Neon}
    C -->|blocked| F1[429 fallback:manual]
    C --> D{Atomic LLM budget reservation<br/>$0.01 of $5/day in Neon}
    D -->|cap hit| F2[503 fallback:manual]
    D --> E[Gemini 3.5 Flash-Lite<br/>responseMimeType JSON + responseSchema<br/>max 1400 output tokens, 9s timeout, no retry]
    E -->|raw JSON| G[Zod intake schema validation]
    G -->|valid| H[Return editable lines<br/>+ inferredFields + note]
    G -->|invalid/timeout/error| F3[422/504/502 fallback:manual]
    H --> I[Visitor reviews every inferred field<br/>cost NOT calculated yet]
    I -->|click Calculate<br/>POST /api/audit lines| J[Audit route]
    J --> K[Zod workload validation]
    K --> L[Deterministic engine<br/>downgrade -> cache -> batch -> route]
    L --> M[(Neon reports<br/>payload JSONB + totals)]
    M --> N[Slug /r/:id<br/>private results view]
    N -->|copy link| O[Public /r/:id<br/>same payload only]
    O --> P[Dynamic OG image<br/>next/og ImageResponse]
    N -->|email form<br/>POST /api/leads| Q[Lead route]
    Q --> R{Honeypot + IP rate limit<br/>10 / hour}
    R --> S[(Neon leads<br/>separate table)]
    S --> T[Resend transactional email]
    T --> U[Visitor inbox with public report link]
    M --> V[Report OG image route]
```

ASCII fallback (same flow):

```text
Browser (localStorage draft)
  |-- POST /api/intake --> rate limit (Neon) --> $5/day reservation (Neon) --> Gemini JSON schema
  |                                               |                                   |
  |                                               v                                   v
  |                                           fallback to manual                Zod validation
  |                                                                                   |
  |<---------------- editable lines with inferred markers <---------------------------+
  |
  |-- click Calculate --> POST /api/audit --> Zod --> deterministic engine --> Neon reports --> /r/slug
  |
  |-- email form --> POST /api/leads --> honeypot + rate limit --> Neon leads --> Resend email --> public link
```

## Data flow, step by step

1. **Describe or fill manually.** `AuditBuilder` is a client component on `/`. It persists `{mode, text, lines, summary, fallbackMessage, result}` to `localStorage` on every change under `leantokens:draft:v1`, so reloads keep the draft. It supports "Describe it" (AI intake) and "Fill it in" (manual, identical engine).
2. **Intake.** `POST /api/intake` validates `{text}` with Zod (20–1,200 chars), applies the per-IP rate limit, then atomically reserves `$0.01` against today's `$5` budget. Only then does it call Gemini with the system prompt and `responseSchema`.
3. **Schema validation.** The model text is parsed as JSON (tolerant of code fences) and checked with Zod: known `modelId` only, 1–5 lines, integer volumes, shares 0–1, `inferredFields` from a closed nine-field enum. On any error the endpoint returns `{ok:false, fallback:"manual", reason, message}` and the UI switches to the manual tab with a role="alert" explanation and one editable default line. The original description is preserved.
4. **Review before pricing.** Successful extraction replaces the lines with editable cards. Every field named in `inferredFields` gets an amber outline + "Inferred" chip; editing a field removes it from that list. The review banner says no cost has been calculated yet. The engine is not called until the visitor presses **Calculate my audit**.
5. **Audit.** `POST /api/audit` re-validates the workload with Zod (never trusts client state), runs `runAudit(lines)` (pure synchronous TypeScript), creates a 10-character slug and writes `{slug, payload, current, optimized, monthly savings, annual savings}` to `reports`. The response returns the report and `/r/:slug`.
6. **Results.** `ResultsReport` renders the headline band, an honesty note for the savings bucket, the optional Meterline capacity callout (>$1,000/month only), the lever chart, per-line breakdowns with top-three model options, and the lead form.
7. **Legal/UX choices.** The public report payload contains only the model/volume/savings audit — `leads` is a separate table keyed by `report_slug` and is never joined for public rendering. The results page tells the visitor what is public.
8. **Lead capture.** `POST /api/leads` validates with Zod, rejects honeypot-filled `website` silently, applies a 10/hour/IP limit, verifies the report exists, inserts the lead (`intent`: `report`, `capacity_call` or `price_alert`, optional company/role/spend band), and sends one Resend email with the public link. Email failures never discard the lead; the UI reports that storage succeeded and delivery is delayed.
9. **Shares and OG.** `/r/[slug]` is a dynamic server component (Neon read). `generateMetadata` builds the title/description/X card; `opengraph-image.tsx` generates a 1200×630 PNG with `next/og` showing the annual savings, current vs optimised monthly spend and line count. Reports persist their full payload, so changing price constants later does not rewrite old public links.
10. **Pricing data.** `lib/models.ts` is the single source of truth: 17 models across 6 providers with input/output/cached/batch rates, capability flags, official source URLs and per-task quality tiers. `PRICING_SOURCES.md` and `MODEL_TIERS.md` are the human audit copies.

## Deterministic cost engine in one paragraph

For each line: current monthly cost = `requests × (input tokens × input rate + output tokens × output rate) / 1M` at list price. **Lever 1 (model swap):** eligible models are those whose task-specific tier ≤ the quality ceiling (`frontier→1`, `balanced→2`, `cheapest→3`); pick the lowest baseline monthly cost, keeping the current model on ties or if it is already cheapest. **Lever 2 (prompt caching):** on the *chosen* model, `requests × input × cacheable share × (input rate − cached-input rate) / 1M`; zero if the model has no cache price. **Lever 3 (batch):** on the post-cache bill, `postCache × batchable share × batchDiscount`; zero if the provider doesn't support batch. **Lever 4 (routing):** if the requirement is not frontier and the chosen model isn't a small model, share `e` of requests moves to the cheapest small model for that task; both models are priced with their own cache/batch treatment (`effectivePerRequestCost`). **Committed capacity:** Meterline's 20% is applied only to the remaining optimised bill and shown separately. Invariant tested: `downgrade + caching + batch + routing = current − optimized` to 1e-10. If the current model is below a frontier requirement, the "downgrade" is negative (an honest cost increase) and the bucket is low/no savings.

## Why this stack

| Choice | Reason | Trade-off accepted |
| --- | --- | --- |
| Next.js 16 App Router + React 19 + TypeScript | One deploy for landing, interactive builder, server routes, dynamic OG rendering, metadata and shared report pages. React Server Components keep pricing data and DB code out of the client bundle. | Heavier than a static page; serverless cold starts; must keep route config compatible with Next 16 (`cacheComponents` disabled for explicit dynamic routes). |
| Tailwind 4 + custom CSS variables | Fast layout, but the visual identity (ledger rules, specimen card, chart colors) is custom CSS instead of a generic component kit. | Two styling layers; CSS is inspected with the anti-slop checklist rather than trusted blindly. |
| Zod 4 at every boundary | Same schemas validate LLM JSON, API inputs and client payloads; errors become human fallback messages instead of 500s. | Duplicate validation on client and server is intentional. |
| Neon Postgres via Vercel Marketplace | Serverless HTTP driver works in Vercel functions without connection pooling worries; relational data separates reports and leads cleanly. | Schema is created lazily on first request; local dev without `DATABASE_URL` uses an in-memory fallback (not durable — documented). |
| Gemini 3.5 Flash-Lite structured output | Cheapest current text model with JSON schema; 9s timeout, 1400 output tokens, no retries. The manual path is always available. | Free-tier limits can vary; model could be retired, so `GEMINI_MODEL` is an env override and failure maps to manual fallback. |
| Resend REST call via `fetch` | One transactional email, no SDK weight; restricted send-only key in production; failure does not break lead storage. | On provider outage the user gets the on-screen report and link but no email; UI says so. |
| next/og `ImageResponse` for OG | Dynamic share card with the savings figure, zero design tooling. | No custom font loaded in the image; uses system sans/mono for reliability at runtime. |

## How LLM cost and latency are bounded

- **Input:** description capped at 1,200 characters by Zod and by the textarea `maxlength`; prompt templates add a fixed ~2.5k-token system prompt including the catalog. Input limit is enforced at the API, not only client-side.
- **Output:** `maxOutputTokens: 1400`; schema allows ≤5 lines and short summary/notes; the model is instructed never to compute costs.
- **Model:** `gemini-3.5-flash-lite` at list $0.30/$2.50 per 1M; one call per explicit visitor click.
- **Latency:** 9-second `AbortSignal.timeout`; no retries; timeout returns 504 with manual fallback; only one LLM call per audit flow.
- **Spend:** before every call `reserveLlmBudget()` runs an atomic `INSERT ... ON CONFLICT DO UPDATE ... WHERE reserved_usd + $0.01 <= $5` in Neon. Worst-case reservation is $0.01/call, so at most 500 calls/day and a true hard ceiling of $5/day even if every call fails or is retried upstream. If the cap is hit the route returns `503 {reason:"budget_exhausted", fallback:"manual", reset:"00:00 UTC"}` and the UI continues in the manual form; no request is sent to Gemini. Failed calls never release the reservation (conservative).
- **Abuse:** IP hash (`sha256(salt:ip)`), fixed-window limits stored in Neon: intake 6/10 min, audit 60/10 min, leads 10/hour; max input sizes; honeypot field on the lead form; generic server error messages; no secrets in client bundle (only server routes touch `GEMINI_API_KEY`, `RESEND_API_KEY`, `DATABASE_URL`).
- **Cost telemetry:** token usage from Gemini is added to `llm_spend` per UTC day; `/api/health` reports database mode and daily budget cap (never secrets).

## What changes for 10,000 reports a day

At ~10k reports/day (~7 reports/minute) the current architecture mostly holds, but these are the deliberate next steps:

1. **Database:** raise Neon compute and use the pooled `DATABASE_URL`; add monthly partitions or a retention job for `reports`/`leads` (30–90 days), keep `payload` JSONB but move OG render inputs to a small `report_summary` table. `reports.slug` PK already supports point lookups.
2. **Rate limiting and budget:** move fixed-window counters and the daily LLM budget to a single-region Redis (Upstash) or provider edge counter so limits are cheap at high volume; keep the same atomic reserve semantics. Rotate keys per day via a secret manager; set a provider-side hard spend limit in addition to app reservation (defense in depth).
3. **LLM intake:** ~10k reports/day × maybe 40% use AI = 4k calls/day; at $0.01 reservation cap that would exceed $5, so the business would need to raise the budget deliberately and use per-plan limits or verified-email quotas. Cache identical normalized descriptions for a short TTL to cut duplicate spend, and keep the no-retry + 9s timeout budget. At that volume the intake cost (~$0.0005/call actual) is still small compared to lead value, but the cap must be an explicit product/billing decision, not a constant.
4. **Email and leads:** queue Resend sends through a background job/queue with retries and idempotency keys (currently inline with 8s timeout); batch/notify Meterline via webhook for `capacity_call` leads; dedupe leads by normalized email per report. Keep the leads table separate from public payload.
5. **Public report & OG:** cache `/r/[slug]` HTML and OG images at the CDN (ISR / `Cache-Control: s-maxage`) because reports are immutable once generated; currently dynamic read on every view is fine for hundreds/day. Pre-generate or store OG PNG in object storage if `next/og` CPU becomes a bottleneck; add edge runtime for OG.
6. **Observability:** structured logs for fallback reasons, p50/p95 latency, token usage and budget remaining; alert when fallback rate >15%, Google returns non-200, or budget used >80% before 18:00 UTC. Add synthetic Playwright smoke test for `/api/health`, `/api/audit`, `/r/:slug` and OG.
7. **Deployment topology:** Vercel functions per route already scale independently; separate `intake` and `leads` into different concurrency limits if needed; if traffic moves to a single region, keep DB in the same region (Neon `iad1` / Vercel default) to avoid cold cross-region reads.
8. **Report correctness at scale:** save `pricingCheckedAt` in the payload; if prices change, old reports stay as snapshots. A price-change alert job would re-run `runAudit` on saved workloads and email only users whose savings moved (bonus roadmap).

## Operations and failure modes

| Failure | User sees | Behind the scenes |
| --- | --- | --- |
| Gemini timeout/5xx/schema mismatch | Amber manual-fallback alert; extracted text retained; manual form prefilled with one line | Reservation kept, usage logged if known; no partial JSON priced |
| Daily budget exhausted | "Today's AI intake allowance is used up" + manual form | No Gemini request; 503 with reset time |
| Resend fails | Lead saved success, email-delivery note; public link visible | Lead committed to Neon; `emailSent:false,emailStatus:provider_error` in response |
| DB unavailable | Generic error on Calculate/lead | Route logs error message (no PII), returns 500; client draft stays in localStorage |
| Invalid/old slug | Styled 404 page | `getReportBySlug` validates slug regex before querying |
| Missing env keys locally | In-memory store; intake falls back to manual | `/api/health` shows `database:"memory"`; server never hard-crashes at build |
