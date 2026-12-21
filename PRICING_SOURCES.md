# Pricing sources

Every number in `lib/models.ts` is a static list price in USD per 1M tokens, checked on **2026-12-21**. The app displays that date wherever costs appear. Prices are not scraped at runtime: a free audit should not fail because a provider's pricing page is slow, and a cached static catalog keeps the engine deterministic. The trade-off is that prices can go stale; the "tell me when prices drop for my stack" lead intent is the feedback loop for updating them.

## OpenAI

Official source: [OpenAI API pricing (markdown export)](https://developers.openai.com/api/docs/pricing.md) and [openai.com/api/pricing](https://openai.com/api/pricing/) — checked 2026-12-21.

| Model | Standard input | Standard output | Cached input | 30m cache write | Batch input | Batch output |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `gpt-6.3-astra` | $8.00 | $40.00 | $0.40 | $10.00 | $4.00 | $20.00 |
| `gpt-6.2-sol` | $2.00 | $10.00 | $0.10 | $2.50 | $1.00 | $5.00 |
| `gpt-6-luna` | $0.10 | $0.50 | $0.01 | $0.125 | $0.05 | $0.25 |

- Rates are for the **short context** band (up to 272,000 input tokens). OpenAI's long-context rates for the same models are higher (for example `gpt-6.3-astra` is $16 input / $60 output); the engine does not auto-detect long context.
- Batch pricing is 50% off standard rates; the engine applies it as `batchDiscount: 0.5`.
- Cached input is available through automatic prompt caching; the engine uses the listed cached-input rate for the cacheable share of input tokens.

## Anthropic

Official source: [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing) — checked 2026-12-21.

| Model | Input | Output | 5m cache write | Cache read | Batch input | Batch output |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `claude-opus-5.5` | $4.00 | $20.00 | $5.00 | $0.20 | $2.00 | $10.00 |
| `claude-sonnet-5.5` | $2.00 | $10.00 | $2.50 | $0.10 | $1.00 | $5.00 |
| `claude-haiku-5.5` (prompts ≤100k tokens) | $0.10 | $0.50 | $0.125 | $0.01 | $0.05 | $0.25 |

- Cache read rates are 0.05× base input for Opus 5.5 and Sonnet 5.5, and 0.10× for Haiku 5.5 up to a 100k-token prompt. The engine only models requests up to that threshold for Haiku; prompts over 100k cost $0.50 input / $2.50 output / $0.05 cache read and are not auto-detected.
- Cache writes (1.25× for 5m, 2× for 1h) are listed for completeness. Steady-state savings assume the prefix is already cached, so repeated cache writes and short-lived workloads can reduce the real saving. The 1h cache is never assumed.
- Batch API is 50% off both input and output, and Anthropic documents that caching and batch discounts stack. The engine applies caching first and batch to the cached bill, matching that documentation.

## Google Gemini

Official source: [Gemini Developer API pricing](https://ai.google.dev/gemini-api/docs/pricing) — checked 2026-12-21.

| Model | Standard input | Standard output | Context caching (read) | Batch input | Batch output |
| --- | ---: | ---: | ---: | ---: | ---: |
| `gemini-4-carbon` | $4.00 | $20.00 | $0.20 | $2.00 | $10.00 |
| `gemini-4-neon` | $3.00 | $15.00 | $0.15 | $1.50 | $7.50 |
| `gemini-3.5-flash-lite` | $0.30 | $2.50 | $0.03 | $0.15 | $1.25 |

- Standard paid tier rates are used. Gemini 4 Carbon and Neon do not have a free tier; 3.5 Flash-Lite does but the estimator conservatively values it at paid rates.
- Carbon and Neon list **implicit caching only** at 5% of input ($0.20 / $0.15). For 3.5 Flash-Lite, cached input is $0.03/M plus an explicit cache-storage fee of $1.00 per 1M tokens per hour. The engine excludes that storage fee, which slightly overstates caching savings for long-lived explicit caches; implicit caching has no separate storage line.
- Batch is 50% off standard token rates. Google's pricing page notes an upcoming cache-write change for Gemini 4 on 2027-01-12; until then the read discount above is what is modeled. The engine never assumes a cache-write charge for Gemini 4 because implicit caching carries none today.

## Mistral

Official source: [Mistral inference pricing](https://docs.mistral.ai/inference/pricing) (linked from [mistral.ai/pricing](https://mistral.ai/pricing/)) — checked 2026-12-21.

| Model | Input | Cached input | Output | Batch |
| --- | ---: | ---: | ---: | --- |
| `mistral-large-4` | $0.70 | $0.07 | $2.10 | 50% off |
| `mistral-5-flash` | $0.21 | $0.025 | $0.60 | 50% off |
| `mistral-5-nano` | $0.105 | $0.0125 | $0.30 | 50% off |

- Mistral lists global standard rates; EU regional endpoints carry a +10% premium that is not modeled.
- `Mistral Large 4` output is $2.10/M in the live table (the FAQ example rounds it to $1.50 for an older price card; the table is authoritative).
- The pricing page's Standard and Batch tabs are documented at a 50% batch discount; cached-input rates are shown in the Cached input column for Large 4, 5 Flash and 5 Nano. We only include those three models.

## DeepSeek

Official source: [DeepSeek Models & Pricing](https://api-docs.deepseek.com/quick_start/pricing) — checked 2026-12-21.

| Model | Off-peak input | Off-peak cache hit | Off-peak output | Peak input | Peak cache hit | Peak output |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `deepseek-v4-pro` | $0.66 | $0.022 | $1.98 | $1.32 | $0.044 | $3.96 |
| `deepseek-flash` | $0.15 | $0.003 | $0.60 | $0.30 | $0.006 | $1.20 |

- Peak hours are 01:00–04:00 and 06:00–10:00 UTC, Monday–Friday, excluding Chinese public holidays; all other hours are off-peak at half price. The engine stores the **peak** rate, which is conservative and avoids overstating savings for visitors whose traffic lands in peak windows.
- DeepSeek publishes two model tiers (`deepseek-flash` and `deepseek-v4-pro`), not three. We include both rather than inventing a third.
- No batch API pricing is listed, so `supportsBatch: false`. Cache-hit "off-peak/peak" rates are used as cached-input prices.
- DeepSeek notes both non-thinking and thinking modes; thinking tokens are billed as output and are not modeled separately.

## Groq (open-weight models on a hosted provider)

Official source: [Supported models on GroqCloud](https://console.groq.com/docs/models) — checked 2026-12-21.

| Model | GroqCloud model id | Input | Output |
| --- | --- | ---: | ---: |
| `Qwen3.8 27B` | `qwen/qwen3.8-27b` | $0.80 | $4.00 |
| `GPT-OSS 120B` | `openai/gpt-oss-120b` | $0.33 | $0.71 |
| `GPT-OSS 20B` | `openai/gpt-oss-20b` | $0.17 | $0.36 |

- Groq's models page currently shows Llama 3.1 8B and Llama 3.3 70B as "Contact Sales" with no public per-token price. A price the engine cannot cite is not a price it will use, so the open-weight roster is Qwen3.8 27B plus GPT-OSS 120B and 20B. All three are open-weight models served by a hosted inference provider.
- No prompt-cache read discount or batch pricing is listed for these GroqCloud models, so `supportsCache: false` and `supportsBatch: false`. If Groq publishes those rates later, both flags and rates live in `lib/models.ts`.

## Non-provider assumptions

- **Meterline committed capacity:** a flat **20% off the remaining optimised bill** (`METERLINE_DISCOUNT_RATE = 0.2`), shown separately from the four self-serve levers. This is the brief's stated assumption, not a quoted provider price.
- No platform minimums, subscription fees, taxes, egress, embedding/vector-store costs, tool-call fees (e.g. web search), fine-tuning, or retry overhead are included. Those belong in a procurement quote, not a self-serve estimate.
- Input/output token counts are visitor-supplied or inferred; different tokenizers can move token counts by 10–30% for the same text (Anthropic notes its Claude 4.7+ tokenizer produces roughly 30% more tokens than older models). Treat the result as a planning estimate.
- The app warns on the report that this is an estimate, not a quote.

## Updating prices

1. Open the official provider pages above; never trust a search snippet or a third-party mirror.
2. Update the constants in `lib/models.ts`, keep the official URL in `PRICING_PAGES`, and bump `PRICING_CHECKED_AT` in `lib/engine.ts` and the display date in the UI footer.
3. Re-run `npm test` (the catalog test checks every model has a source URL and valid cache/batch fields) and `npm run build`.
4. If a model is renamed or retired, map old reports to the new id rather than deleting it if saved reports still reference it. Reports store the full line result, so historic public links keep working.
