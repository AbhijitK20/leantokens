# Unit economics

These are rough planning numbers with assumptions stated so they can be argued with. They are not actuals.

## What a converted customer is worth

Assume the target buyer (15–80 person Series A/B SaaS, $1.5k–$30k/month inference spend) lands on Meterline after the audit with an **initial committed-use contract of $2,000/month in API capacity**, i.e. **$24,000 ACV in revenue**. That is deliberately mid-range: below the $30k/quarter enterprise deals, above a $300/month starter bill. Assume Meterline buys committed provider capacity/wholesale at a blended **25% gross margin after infrastructure and routing costs** (list minus supplier cost minus serving overhead). That gives:

- Gross profit per customer: **$500/month ($6,000/year)**
- With 2% monthly logo churn (18-month average life): **LTV gross profit ≈ $9,000**
- If gross margin is only 15%: $300/month, $1,800/year, LTV $5,400. If it is 35%: $700/month, $8,400/year, LTV $12,600.

The tool is free and the audit itself carries only small variable costs: Gemini 3.5 Flash-Lite extraction at roughly **$0.001–$0.003 per intake** (pricing page: $0.30/$2.50 per 1M tokens; capped at 1,400 output tokens), Neon and Vercel Hobby/Pro hosting in the tens of dollars per month at this volume, and Resend's free/low-tier email quota. Even 1,000 AI intakes/day is a few dollars per day, not a gross-margin problem. The $5/day hard cap is a safety valve, not a scaling plan; if usage grows, raise it deliberately or gate with per-email quotas.

## CAC by channel

Assume loaded founder/engineer time costs **$100/hour** (the opportunity cost).

| Channel | Monthly time/cost | Expected new paying customers/month | CAC | Notes |
| --- | ---: | ---: | ---: | --- |
| Founder content + community (HN, Reddit, DMs, teardown) | $4,000 (40h) | 2.5–3.5 | **$1,150–$1,600** | Organic; scales only with better conversion and sharing, not headcount. |
| Sales-assisted capacity call for high-savings leads | $100 per 30-min review; 5 calls per close | adds $500 per customer | **$500 add-on** | $100 × 5 calls = $500 per closed customer at a 20% call→paid rate. Blended with content: **~$1,700–$2,100**. |
| Embedded in Meterline gateway invoice/dashboard | $1,500 one-time build + $200/mo maintenance | 4–8 at 5–10k gateway accounts | **$250–$450** | The channel only Meterline owns; assumes 0.1–0.15% monthly conversion from eligible invoice recipients; needs to be tested. |
| Newsletter sponsorship (not used in zero-budget GTM, future) | $2,500 per send | 0.4–0.8 | **$3,100–$6,250** | At $2k ACV and 25% margin, this only works with much higher landing conversion or larger contract sizes. Not worth scaling yet. |
| Price-drop alert / lifecycle | ~$0.003/email | 0.1–0.3 | **<$50** | Expansion and re-activation, not primary acquisition. |

At the base case of $500/month gross profit per customer, a **$1,800 CAC is a 3.6-month gross-profit payback and ~5× LTV/CAC**. If gross margin is 15%, the same CAC pays back in 6 months and LTV/CAC is ~3×, still viable but tight. Content CAC must fall below ~$2,000 or contract size must rise as competition for attention increases.

## Conversion rates needed

Funnel from finished audit to closed customer (assume only savings >$1,000/month are call-eligible):

- **Completed audit → saved email report: 30%** (lead form is after results; no login).
- **Saved lead → high-savings qualified (>$1k/mo): 20%** of all saved leads (the product's honesty bucket; most visitors have small bills).
- **High-savings lead → booked capacity call: 40%** (Meterline-only callout + follow-up email).
- **Booked call → paying customer: 20%** (5 calls per close).

Combined: `0.30 × 0.20 × 0.40 × 0.20 = 0.48%` of completed audits become customers; one customer needs **~208 completed audits**, or **~416 visitors** at a 50% start→complete rate. If all four rates improve to 35% × 25% × 50% × 25%, one customer needs ~91 audits (~182 visitors), and paid CAC falls below $800.

At $4,000/month founder-content cost producing ~1,200 visitors: 1,200 / 416 ≈ **2.9 customers/month** in the base case; CAC ≈ $4,000 / 2.9 = **$1,380 plus $500 call cost = $1,880**. Break-even on monthly gross profit occurs around 4 customers/month at $500 gross profit (revenue less variable cost) or ~7–8 months to repay the fixed content cost from a single cohort — the LTV is earned over 18 months, not month one.

## What must be true for $1M ARR in 18 months

$1M ARR at $2,000/month average = **42 active paying customers**. With 2% monthly churn, steady-state gross adds needed ≈ 1.7/month just to stand still; with the base funnel (~0.48% of audits → customer), 3.2 gross adds/month needs **~670 completed audits/month (~1,350 visitors/month)**. That is roughly 50 visitors/day, achievable from HN/Reddit/newsletters plus the gateway embed if the loop compounds.

The conditions, stated plainly:

1. **High-savings share stays ≥15–20% of saved leads.** If most reports show <$1k/month savings, Meterline has no pipeline; either the tool attracts too-small users or needs usage-import/enterprise prefill.
2. **Lead capture ≥30% after results.** Below 15% after 500 completed audits, the page or trust signal is failing.
3. **Call booking ≥40% and close ≥20%.** At 10% close, CAC triples and the model breaks unless contract size doubles.
4. **Gross margin ≥25% and churn ≤2%/month.** At 15% margin and $2k ACV, 42 customers produce only $126k annual gross profit — not enough to fund a team; Meterline needs either larger contracts ($4k+/mo) or lower service delivery cost.
5. **The gateway/invoice channel converts at ≥0.1%/month of eligible accounts or founder-led content produces ≥3 customers/month by month 6.** If both fail, $1M ARR is not reachable at this CAC.
6. **Price changes do not make the audit stale.** Re-check prices monthly and use the price-drop list to keep high-savings users engaged until they commit.

The honest read: at $2k contracts the math works only if the gateway distribution channel is real and repeatable; the public website alone is a strong lead magnet but likely a 6–12 month compounding channel, not the sole path to $1M ARR.
