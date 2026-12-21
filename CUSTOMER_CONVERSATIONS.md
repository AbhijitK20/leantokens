# Customer conversations

> **Status: NOT READY TO SUBMIT — real conversations required.**
>
> The brief is explicit: these must be three **real** 10–15 minute conversations with people who pay for LLM APIs (developers, founders, or engineering leads), and invented interviews are an instant rejection. I will not invent names, companies, quotes, or spend numbers. This file contains the discussion guide and a strict template so Abhijit can run the three conversations (30–45 minutes total), then fill each section with real notes. Do not submit this file until the three sections are replaced with real notes and the status block above is removed.

## How to get usable notes quickly

Talk to three people who have actually paid an LLM API bill in the last 90 days — a founder or engineer from a college startup group, an internship teammate who built an LLM feature, or a senior from a hackathon/project. A real bill can be $20/month; the brief says "people who pay for LLM APIs", not "$10k/month". Ask permission to take notes and to quote them by initial/role only. Record the call with consent or take notes live.

**10–15 minute guide**

1. "What are you building right now, and what LLM features are live or in beta?" (get stage/team size/spend band)
2. "Which models/providers do you use for which jobs? How did you pick them at launch?"
3. "When was the last time you actually looked at the monthly API bill? What did you do about it?"
4. "Have you tried prompt caching, batch pricing, routing to a smaller model, or committed capacity? What stopped you?"
5. "Who owns the bill and would have to approve a change?"
6. "If a free tool gave you a line-by-line savings estimate, what would make you trust it enough to share it with your team? What would make you close the tab?"
7. "Would you pay for a 20%-off committed-capacity option if it came with a 15-minute call? At what monthly savings would it be worth your time?"

Do not lead with "would you use my tool?" — ask about the last real bill decision first.

## Template for each real conversation

### Conversation 1 — [Initials], [Role], [Company stage], [monthly LLM spend band]

- **Who / context (when, how long, channel):**
- **Direct quotes (3+):**
  - "..."
  - "..."
  - "..."
- **Most surprising thing they said:**
- **What it changed in the product:**
- **Word count check:** 150–300 words

### Conversation 2 — [Initials], [Role], [Company stage], [monthly LLM spend band]

- **Who / context (when, how long, channel):**
- **Direct quotes (3+):**
  - "..."
  - "..."
  - "..."
- **Most surprising thing they said:**
- **What it changed in the product:**
- **Word count check:** 150–300 words

### Conversation 3 — [Initials], [Role], [Company stage], [monthly LLM spend band]

- **Who / context (when, how long, channel):**
- **Direct quotes (3+):**
  - "..."
  - "..."
  - "..."
- **Most surprising thing they said:**
- **What it changed in the product:**
- **Word count check:** 150–300 words

## Inputs to change once real notes exist

- **Trust:** if interviewees say they would not share workload details, add a "run locally/in your browser" manual calculation or a privacy-first explanation above the description box before asking for lead capture.
- **Pricing assumptions:** use each person's real spend band to update `UNIT_ECONOMICS.md` contract size and high-savings threshold; do not keep guessed $2,000/month if conversations say $300–$800.
- **Feature priority:** if caching or batch is not understood, add a one-line explainer/tooltip near the lever chart; if committed capacity is mistrusted, move the Meterline 20% math and contract terms higher in the callout.
- **Channel:** ask where they read about cost optimization; update `GTM.md`'s community list with the real answers instead of guessing.
- **Do not backfill quotes from imagination.** If an interview is 8 minutes or only yields two quotes, write that honestly and schedule another.
