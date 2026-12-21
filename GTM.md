# Go-to-market

## Exact target user

**Head of Engineering, VP Engineering, or founding CTO at a 15–80 person Series A/B B2B SaaS company** that has 3–15 engineers, ships one or more LLM features to customers, and spends roughly **$1,500–$30,000/month** on inference APIs across two or more providers. They own the engineering budget, feel the invoice personally, and have no dedicated FinOps or procurement person. The secondary buyer is a **founding engineer at a seed-stage AI product** spending $300–$2,000/month who has been told to "cut burn before the next board update" and has no idea which requests need a frontier model.

Not the target: hobbyists with $0–$50 bills, enterprises with committed-use contracts already negotiated, or platform teams large enough to have a cost-engineering function.

## The moment they need it

The monthly OpenAI/Anthropic/Google invoice lands and is **20–80% higher than last month**, or the board deck asks for gross-margin improvement after an LLM feature grew faster than revenue. They paste "reduce OpenAI API costs" or "prompt caching savings calculator" into Google, or ask in a Slack/Discord with four conflicting answers from a 2023 blog post. They do not want a 40-page procurement playbook; they want a defensible number they can take to their next engineering stand-up today.

## Where they spend time online

- **Hacker News** — Show HN launch and comments on LLM pricing / "our API bill" threads.
- **Reddit** — r/LocalLLaMA, r/LLMDevs, r/ExperiencedDevs (cost threads only; respect self-promo rules).
- **Discords/Slacks** — AI Engineer community, Latent Space Discord, LangChain/LlamaIndex communities, YC founder Slack channels.
- **Newsletters** — Latent Space, The Pragmatic Engineer, Bytes, Ben's Bites, Lenny's Newsletter; founders read the free Tuesday editions.
- **X lists** — AI infra founders, DevTools eng leaders, "build in public" CTOs posting monthly MRR/burn updates.

## First 100 users in 30 days, no paid budget

Pick one rhythm and repeat it. Weeks 1–2: publish a **teardown on Hacker News and Reddit** titled "We priced a common AI support stack across 17 models and found 60–90% of the bill is avoidable" using LeanTokens' own `/sample` report as the artifact. In parallel, send **50 personalized DMs/emails** to seed/Series A founders who publicly posted about shipping LLM features, each with a 3-line Li‑micros analysis and a private draft audit link (use only public workload descriptions, no scraping of private usage).

Weeks 2–3: land **3 free guest teardowns** in niche engineering newsletters (offer the report as exclusive data), and post a comment-first build log in **2 founder Slacks** where tool links are allowed. Add a "Copy link" loop: every public report has a dynamic OG card with the savings figure, so a founder sharing it in their team channel or on X gives free impressions with the number doing the clickbait.

Weeks 3–4: convert attention into a lead magnet — **"Send me your stack, get a one-page audit and a Meterline capacity quote within 24 hours"** — and publish the first 5 anonymized before/after totals with permission. Target 100 email-saved reports, not just visits. Every report also offers the price-drop alert, which keeps the list alive without a drip newsletter. No paid ads; the only "spend" is founder/engineer time.

## One distribution channel only Meterline could use

**The Meterline routing gateway's monthly invoice/dashboard.** Meterline already sees aggregate request mix and token spend for customers on its gateway, and sells committed-use API capacity at a discount. Put a **"Your bill could be 63% lower" audit widget** inside the Meterline customer dashboard and the monthly usage email, auto-prefilled with the customer's real model split and token volumes. That is a usage-based trigger no generic cost calculator has: Meterline knows the customer just crossed a spend threshold, can put the savings figure next to the existing invoice, and can convert the high-savings audit into a capacity review in one click. For non-customers, the gateway's public blog/CDN and marketplace partnerships are secondary; the dashboard/invoice line is the channel only Meterline owns.

## What good week-1 numbers look like

For a Show HN + Reddit launch from a standing start on the assignment's own channels, a good first week is:

- **1,500–2,500 unique visitors** across HN front page, r/LLMDevs and one newsletter mention.
- **35–45% audit completion** (visitor starts a description/manual line and presses Calculate).
- **40–50 email-captured reports** (roughly 30–35% of completed audits).
- **6–12 high-savings reports (>$1,000/month)** — the only leads Meterline calls.
- **3–5 capacity-review calls booked**, with **1 closed pilot** or at least one POC started by day 30.
- **10%+ public-link copy rate** and **2.5+ views per shared report** — evidence the growth loop works, not only the launch spike.

If week 2 drops more than 60% without a shareable report being posted by a real user, the loop is not working and the channel mix needs changing (see `METRICS.md`).
