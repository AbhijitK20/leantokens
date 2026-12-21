# Metrics

## North Star metric

**Qualified high-savings reports per week** — a completed audit whose self-serve monthly savings exceed **$1,000/month** (the threshold at which the brief makes Meterline's capacity offer prominent) and whose visitor has seen the results screen. This is the only weekly number that simultaneously proves:

- someone trusted the tool enough to finish entering real workload numbers,
- the workload is large enough for Meterline to sell committed capacity against, and
- the economics in `UNIT_ECONOMICS.md` can work.

Daily active users is the wrong metric for a free diagnostic people use a few times a year. So is raw traffic or "audits started": both can spike on a launch day without producing a single qualified lead. Even completed audits is a vanity metric if most show $20/month savings. I would report completed audits and saved leads as inputs, with qualified high-savings reports as the North Star.

## Three input metrics that drive it

1. **High-savings rate** = qualified high-savings reports ÷ completed audits. It tells us whether we are attracting teams with meaningful bills (and whether the model catalog is finding real savings) versus a crowd of tiny projects. Target ≥15–20%.
2. **Audit completion rate** = completed audits ÷ audits started. It measures the friction of intake and the review step (especially schema fallback rate and manual-form drop-off). Target ≥40–50% of started audits; fallback rate should stay below 15%.
3. **Lead capture rate** = saved email reports ÷ results viewed. It is the trust proxy right after a stranger sees a savings figure; if it falls below ~20–25% after 500 completed audits, the results page or privacy story is the problem. Track `price_alert` signups separately so a low-savings report is not counted as a sales lead.

## What to instrument first

A privacy-light funnel with no raw prompt text:

- `landing_viewed`, `intake_started`, `intake_completed`, `intake_fallback` (with `reason`: timeout/invalid/upstream/budget/rate_limit), `manual_tab_opened`, `audit_calculated`, `results_viewed`, `audit_savings_bucket` (low/moderate/high), `share_copied`, `public_report_viewed` (per slug), `lead_submitted` (intent: report/capacity_call/price_alert; company optional), `lead_email_sent_true/false`, `meterline_callout_clicked`, `capacity_review_requested`.
- Operational: p50/p95 intake latency, Gemini token usage and remaining daily budget, DB error rate, periodic verification that every `pricingUrl` returns 200, and number of reports with `upgradeRequired=true` (signals mismatch between user quality bar and current model).
- Week-1 benchmark against GTM targets: 1,500+ visitors, 40%+ completion, 40+ saved reports, 6–12 high-savings reports.

## Number that would make me change direction

If after **500 completed audits** (or 6 weeks of promotion), **high-savings rate is below 5%** — or if we have fewer than **3 capacity calls booked from 20 high-savings reports** — I would pivot the core use case rather than add features. The likely reason is that self-serve traffic consists of small teams whose savings do not justify Meterline's minimum contract; the fix is to move upmarket: require a usage CSV import or Meterline gateway prefill, prefill from a short company bill, and gate the Meterline callout behind a minimum bill. A second trigger: if **audit completion drops below 20%** after the first 100 starts even with manual fallback working, the input form is too heavy, and I would collapse token estimates into presets before touching acquisition. Conversely, if lead capture is strong (>35%) but calls booked are low (<10% of high-savings leads), the product is working but the handoff email/call CTA needs work — not the cost engine.
