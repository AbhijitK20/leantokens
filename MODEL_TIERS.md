# Quality tiers by task

The cost engine never asks an LLM which model is "better". It uses a static, readable matrix of quality tiers per task type. Two models with the same tier are treated as interchangeable for that task; the cheaper list-price model wins.

## How tiers map to the user's quality requirement

| User choice in the form | Label | Eligible tiers | Routing? |
| --- | --- | --- | --- |
| `frontier` | Must stay frontier | 1 only | Off — no downgrade to small models |
| `balanced` | Good enough is fine | 1 and 2 | On for the task's easy-request share |
| `cheapest` | Cheapest that works | 1, 2 and 3 | Off if the winner is already a small model |

Tier definitions:

- **1 — Frontier.** Highest-capability tier for that task; must be safe to use without a quality conversation.
- **2 — Production.** Good enough for customers in production, but not the top-end capability tier. This is what "good enough is fine" unlocks.
- **3 — Economy.** Cheap, fast, small models and budget tiers. Great for high-volume simple work; not assumed to carry a frontier requirement.

Tiers are assigned **per task**, not per provider. A provider's flagship lands in tier 2 overall if independent and provider evidence places it below the frontier on these workloads. Conversely, a small model can sit in tier 2 for a narrow task where providers position it for that job.

## The matrix

`1` = frontier, `2` = production, `3` = economy. This is exactly `tierByTask` in `lib/models.ts`.

| Model | Chat | Classification / extraction | Summarisation | Code | RAG / Q&A | Agentic / multi-step |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| OpenAI GPT-6.3 Astra | 1 | 1 | 1 | 1 | 1 | 1 |
| OpenAI GPT-6.2 Sol | 2 | 2 | 2 | 2 | 2 | 2 |
| OpenAI GPT-6 Luna | 3 | 3 | 3 | 3 | 3 | 3 |
| Anthropic Claude Opus 5.5 | 1 | 1 | 1 | 1 | 1 | 1 |
| Anthropic Claude Sonnet 5.5 | 2 | 2 | 2 | 2 | 2 | 2 |
| Anthropic Claude Haiku 5.5 | 3 | **2** | **2** | 3 | 3 | 3 |
| Google Gemini 4 Carbon | 1 | 1 | 1 | 1 | 1 | 1 |
| Google Gemini 4 Neon | 2 | 2 | 2 | 2 | 2 | 2 |
| Google Gemini 3.5 Flash-Lite | 3 | **2** | **2** | 3 | 3 | 3 |
| Mistral Large 4 | 2 | 2 | 2 | 2 | 2 | 2 |
| Mistral 5 Flash | 2 | 2 | 2 | **3** | 2 | **3** |
| Mistral 5 Nano | 3 | 3 | 3 | 3 | 3 | 3 |
| DeepSeek V4 Pro | 2 | 2 | 2 | 2 | 2 | 2 |
| DeepSeek Flash | 3 | 3 | 3 | 3 | 3 | 3 |
| Groq Qwen3.8 27B | 2 | 2 | 2 | 2 | 2 | 2 |
| Groq GPT-OSS 120B | 2 | 2 | 2 | 2 | 2 | 2 |
| Groq GPT-OSS 20B | 3 | 3 | 3 | 3 | 3 | 3 |

## Sources used for placement

Every placement points to a public provider page and/or a continuously updated public leaderboard. Because leaderboards move and access to every benchmark behind them is not equal, these are deliberately coarse tiers with explicit judgment calls.

Provider documentation and model cards:

- OpenAI: [API models documentation](https://developers.openai.com/api/docs/models), [pricing](https://developers.openai.com/api/docs/pricing.md)
- Anthropic: [Claude models overview](https://platform.claude.com/docs/en/about-claude/models/overview), [pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Google: [Gemini models](https://ai.google.dev/gemini-api/docs/models) and [pricing](https://ai.google.dev/gemini-api/docs/pricing)
- Mistral: [Mistral models overview](https://docs.mistral.ai/models) and [inference pricing](https://docs.mistral.ai/inference/pricing)
- DeepSeek: [API docs home](https://api-docs.deepseek.com/) and [Models & Pricing](https://api-docs.deepseek.com/quick_start/pricing)
- Groq: [Supported models](https://console.groq.com/docs/models)

Cross-provider public benchmark and leaderboard sources:

- [Artificial Analysis — models leaderboard](https://artificialanalysis.ai/leaderboards/models) (composite quality and speed)
- [LMArena leaderboard](https://lmarena.ai/leaderboard) (human pairwise preference)
- [SWE-bench](https://www.swebench.com/) (repository-level code repair)
- [LiveCodeBench](https://livecodebench.github.io/) (contamination-controlled coding)
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html) (tool calling / agentic building block)
- [MMLU-Pro](https://huggingface.co/datasets/TIGER-Lab/MMLU-Pro) and [GPQA](https://github.com/idavidrein/gpqa) (knowledge and reasoning)
- [IFEval](https://huggingface.co/spaces/google/IFEval) (instruction following)

## Where I had to use judgment

I could not run an independent eval across 17 models in a six-day build, and rankings on public leaderboards disagree by task and change weekly. So these placements encode a deliberately conservative product judgment:

1. **Frontier is only three models:** GPT-6.3 Astra, Claude Opus 5.5 and Gemini 4 Carbon. They are the current top tier at their providers on the boards above. Everything else is capped at tier 2 or below. This avoids telling a user with a "must stay frontier" requirement that a cheaper model is safe when I cannot prove it.
2. **Provider flagship does not automatically mean frontier.** Mistral Large 4 and DeepSeek V4 Pro are flagships of cheap, capable families, not frontier peers at $0.70–$1.32 input. Placing them in tier 2 keeps their cost advantage when the user says "good enough", while never overriding a frontier requirement.
3. **Open-weight models**: Qwen3.8 27B and GPT-OSS 120B are placed in tier 2 on the strength of their public open-weight benchmark standing and provider serving pages; GPT-OSS 20B is tier 3. Groq's model cards plus Artificial Analysis/LMArena/SWE-bench are the evidence base. No public cache or batch rate exists for Groq, so those levers are honestly shown as $0.
4. **Two narrow promotions.** Claude Haiku 5.5 and Gemini 3.5 Flash-Lite are promoted to tier 2 for **classification/extraction** and **summarisation** only. Both providers position their small fast models for high-volume structured output and summarisation (see their model docs), where the gap between small and mid-tier models is smallest. They stay tier 3 for chat, code, RAG and agentic work.
5. **Mistral 5 Flash is split.** It is tier 2 for chat, classification, summarisation and RAG, but tier 3 for code and agentic/multi-step. It is very cheap ($0.21/$0.60) with a mid-tier model card, yet code and agentic work are where small/cheap models most often fail subtly; without task-specific evidence I did not let it clear a "good enough" bar there. This is the most debatable call in the matrix and the first row I would revisit with real evals.
6. **DeepSeek Flash is economy across the board.** DeepSeek only publishes two price tiers; the cheaper `deepseek-flash` is mapped to tier 3 and the flagship `deepseek-v4-pro` to tier 2. We do not invent a mid model.
7. **Agentic is strict.** Tool use and multi-step reliability is where cheap models fail most often. Only tier-1 and tier-2 models are assumed good enough for a "balanced" agentic workload; there is no small-model promotion for agentic work, and routing is off entirely under a frontier requirement.

## Easy-request routing shares

Routing assumes that some share of easy requests can go to the cheapest small model (`role: small`) without hurting quality. These shares are planning assumptions, not measurements, and are stated in the UI and in `lib/engine.ts` (`EASY_SHARE_BY_TASK`):

| Task | Easy share | Reasoning |
| --- | ---: | --- |
| Chat | 25% | Greetings, short lookups and simple FAQs; hard conversations stay on the recommended model. |
| Classification / extraction | 70% | Short templated extractions dominate; long-tail ambiguous labels stay with the main model. |
| Summarisation | 45% | Boilerplate and short recaps; nuanced synthesis stays on the main model. |
| Code generation | 15% | Snippets and boilerplate; design, debugging and repo context stay on the main model. |
| RAG / Q&A | 35% | Single-fact lookups; multi-hop synthesis stays on the main model. |
| Agentic / multi-step | 10% | Simple tool-call turns; planning and recovery steps stay on the main model. |

Routing is disabled when the user picks "must stay frontier" or when the recommended model is already a small model. The routing saving is computed against the already-cached and already-batched bill so it can never double-count another lever.
