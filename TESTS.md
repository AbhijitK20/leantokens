# Automated tests

Run everything:

```bash
npm test                # Vitest, 35 tests across 4 files
npm run lint            # ESLint (flat config, next/core-web-vitals + TS)
npm run typecheck       # tsc --noEmit
npm run build           # production build (also type-checks route props)
```

The GitHub Actions workflow `.github/workflows/ci.yml` runs install → lint → typecheck → test → build on every push to `main` and pull request. The test environment is Node (`vitest.config.ts` aliases `@` to the repo root); no API keys or database are needed for the unit suite. `tests/db.test.ts` deletes `DATABASE_URL` at import time so it always exercises the in-memory fallback and budget/rate-limit logic deterministically.

Minimum bar from the brief: ≥8 tests, ≥5 on the cost engine (including one proving levers are not double-counted), ≥2 on validating LLM output. This suite has **35 tests**: 13 cost-engine, 11 validation/intake-schema, 6 Gemini request/handling, 5 storage/rate-limit.

## `tests/cost-engine.test.ts` — 13 tests

Run: `npx vitest run tests/cost-engine.test.ts`

Cost engine (`lib/engine.ts`) and catalog:

1. **computes current monthly cost from input and output list prices** — $28.00 for 1,000 requests × (1k in × $8 + 500 out × $40)/1M.
2. **picks the cheapest model that clears a balanced chat bar** — from GPT-6.3 Astra, balanced chat picks Mistral 5 Flash ($0.51/mo baseline), and the downgrade bar equals current − recommended baseline before levers.
3. **does not downgrade below a frontier requirement; it upgrades instead** — GPT-6.2 Sol under "must stay frontier" upgrades to Claude Opus 5.5 (tie at $14 broken by catalog order), negative downgrade −$7, `upgradeRequired: true`, routing off.
4. **keeps the current model when it is already the cheapest eligible option** — Mistral 5 Nano under cheapest chat at 1k requests is already optimal, ~$0.255, zero savings.
5. **values caching at the recommended model's real cache-read price** — Claude Opus 5.5 frontier, 50% cacheable input: 1M input tokens × 50% × ($4 − $0.20) = $1.90; optimized $12.10.
6. **applies batch discount to the batchable share after caching** — adds 40% batchable: 50% × 40% × $12.10 = $2.42 batch; optimized $9.68; total savings $4.32.
7. **does not charge caching savings at the old model's rate after a downgrade** — caching from Astra and from Mistral 5 Flash produce the identical $0.0925 cache saving because the recommended model is Mistral 5 Flash in both cases. Proves the engine does not take caching savings on a model it just recommended replacing.
8. **routes easy requests to a small model on the leftover traffic only** — balanced chat with cache 20% and batch 30% routes 25% to Mistral 5 Nano; routing > 0; levers sum equals monthly savings.
9. **turns routing off for a frontier requirement** — `easyShare` 0, `easyModelId` null, routing $0 even with cache/batch set.
10. **ignores cache and batch discounts when a model does not support them** — Groq GPT-OSS 120B has `supportsCache: false`, `supportsBatch: false`; `effectivePerRequestCost` with 80% cacheable and 100% batchable equals the plain list cost.
11. **makes the four lever bars sum exactly to current minus optimized** — four varied lines (demo + code + RAG): `downgrade + caching + batch + routing` equals `monthlySavingsUsd`, equals current − optimized, and equals sum of line savings to 1e-10. This is the no-double-count proof.
12. **computes Meterline's 20% on top of the optimized bill, never inside self-serve savings** — high bucket demo: extra = optimized × 0.2; with-Meterline = optimized × 0.8; with-Meterline savings = self-serve savings + extra; lever sum still equals self-serve savings.
13. **marks honest low-savings outcomes instead of inventing savings** — already-optimal Mistral 5 Nano: monthly savings 0, bucket `low`, annual savings 0.

## `tests/validation.test.ts` — 11 tests

Run: `npx vitest run tests/validation.test.ts`

LLM output / Zod schemas (`lib/validation.ts`, catalog invariants):

1. **accepts a valid structured intake response** — 2-line fixture parses, line count and batch share preserved.
2. **rejects an unknown model id instead of guessing** — `openai:gpt-4-class` fails schema with a model/schema error; no fuzzy mapping.
3. **rejects out-of-range shares and non-integer volumes** — `cacheableShare: 1.4` and `requestsPerMonth: 42.5` both fail.
4. **rejects empty or oversized line lists** — 0 lines and 6 lines fail (max 5 for AI intake).
5. **parses JSON wrapped in a fenced block and rejects malformed output** — ` ```json ... ``` ` and prose-prefixed JSON accepted; "not json at all" and truncated `{"summary":` rejected.
6. **rejects inferred fields that are not real workload fields** — `madeUpField` in `inferredFields` fails the enum.
7. **accepts 1–8 valid workload lines and strips client-only fields** — trims name, removes `inferredFields`/`note` before audit, keeps model and shares.
8. **rejects empty, oversized or invalid workload input** — 0 lines, 9 lines, unknown model, and 0 requests all fail; error text checked ("At least 1 request").
9. **validates lead form fields and defaults** — lowercases/trims email, defaults `intent`, `wantsCall: false`; rejects bad slug and bad email.
10. **keeps the catalog at six providers with cited official sources** — 6 providers, ≥17 models, every `sourceUrl` https, positive input/output, cached < input when supported, batch discount > 0 when supported; each provider has ≥2 models (DeepSeek exactly 2, no invented third).
11. **has an intake schema export with at least one required line** — direct `intakeResponseSchema` acceptance of the fixture.

## `tests/intake.test.ts` — 6 tests

Run: `npx vitest run tests/intake.test.ts`

Gemini request shape and failure handling (`lib/intake.ts`, mocked `fetch`; no network):

1. **requests structured JSON and keeps the API key out of the body** — `responseMimeType: "application/json"`, uppercase `responseSchema.type === "OBJECT"`, modelId enum includes `openai:gpt-6.2-sol`, body contains workload markers and anti-injection instruction, does not contain "API_KEY".
2. **estimates Gemini spend from token usage** — 1M in + 1M out = $0.30 + $2.50 = $2.80; zero usage = 0.
3. **returns a valid parsed payload on success** — mocked Gemini response parsed, line name checked, token usage extracted, URL contains `models/gemini-3.5-flash-lite:generateContent?key=test-key`, body does not contain the key.
4. **rejects a response that fails schema validation instead of guessing** — out-of-range cache share returns `ok:false`, `reason:"invalid"`, message mentions schema check, usage still recorded (220/180 tokens).
5. **maps timeout and upstream errors to clear fallback reasons** — `TimeoutError` → `reason:"timeout"`, message matches "took too long"; HTTP 500 → `reason:"upstream"`, message matches unavailable/manual.
6. **returns not_configured without making a network call when the key is missing** — empty key → `not_configured`; fetch mock not called.

## `tests/db.test.ts` — 5 tests

Run: `npx vitest run tests/db.test.ts`

In-memory storage fallback, budget cap and rate limit (`lib/db.ts`, `lib/rate-limit.ts`):

1. **uses the in-memory store locally and round-trips a public report** — save report with slug `AbC123_-xy`, read back same totals and 2 lines; missing and invalid slugs return null.
2. **stores a lead separately from the public report payload** — save report + insert lead; public report JSON contains neither email nor company.
3. **enforces a hard daily LLM cap of $5 in $0.01 reservations** — 500 reservations allowed, 501st rejected with spent $5 and remaining $0; spend row records 500 requests / $5. (If this test fails, the cost cap is broken.)
4. **never lets an env var raise the daily budget above $5** — `DAILY_LLM_BUDGET_USD=50` still returns 5; `1.5` lowers it to 1.5.
5. **blocks a bucket after its fixed-window limit** — limit 2/600s allows two calls, third rejected with retryAfterSec > 0, window resets after 15 minutes.

## Manual / browser verification (not in `npm test`)

These were exercised after deploying to Vercel and against Neon Postgres + live Gemini + Resend:

- Live plain-English intake of the assignment example: 2 lines extracted, 12 inferred flags shown, review banner visible, no cost displayed until Calculate.
- Demo workload via manual tab: current $2,312/mo → optimised $30.16/mo, $27,382/yr self-serve savings, high-savings Meterline callout ($6.03/mo extra), 99% savings rate; levers sum $2,281.84.
- Lead form capacity-call flow: stored in Neon and Resend accepted the email; public report `/r/ukD6CXdPZU` contains no email/company.
- Public report `/r/NjuKJjPT4V` title/meta and `/opengraph-image` returns a 1200×630 PNG; public report `/r/ukD6CXdPZU` contains no email/company.
- Home and report pages have no horizontal overflow at 390 px mobile width (after fixing the visually-hidden chart table contributing to scroll width).
- Lighthouse mobile on `https://leantokens-indol.vercel.app/`: **Performance 96, Accessibility 100, Best Practices 100, SEO 100** (LCP 1.9 s, TBT 30 ms, CLS 0); summary in `docs/lighthouse-mobile-home.json`.
- Build: Next 16.5.3 production build passes; `npm run lint` clean; `tsc --noEmit` clean.
