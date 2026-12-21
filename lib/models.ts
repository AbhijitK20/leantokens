import {
  PROVIDERS,
  PROVIDER_LABELS,
  type ModelInfo,
  type ProviderId,
  type QualityTier,
  type TaskType,
} from "./types";

const PRICING_PAGES: Record<ProviderId, string> = {
  openai: "https://developers.openai.com/api/docs/pricing.md",
  anthropic: "https://platform.claude.com/docs/en/about-claude/pricing",
  google: "https://ai.google.dev/gemini-api/docs/pricing",
  mistral: "https://docs.mistral.ai/inference/pricing",
  deepseek: "https://api-docs.deepseek.com/quick_start/pricing",
  groq: "https://console.groq.com/docs/models",
};

function tiers(
  t: QualityTier,
  overrides: Partial<Record<TaskType, QualityTier>> = {},
): Record<TaskType, QualityTier> {
  return {
    chat: t,
    classification: t,
    summarization: t,
    code: t,
    rag: t,
    agentic: t,
    ...overrides,
  };
}

type ModelSeed = Omit<ModelInfo, "sourceUrl">;

const SEEDS: ModelSeed[] = [
  // OpenAI — pricing checked 2026-12-21 (short context, ≤272k tokens).
  {
    id: "openai:gpt-6.3-astra",
    provider: "openai",
    name: "GPT-6.3 Astra",
    role: "flagship",
    inputPerM: 8,
    outputPerM: 40,
    cachedInputPerM: 0.4,
    cacheWritePerM: 10,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Short-context standard rate (≤272k input tokens)",
    pricingNote: "Flagship. Batch is 50% off; 30m cache write $10/M; long context ~2×.",
    tierByTask: tiers(1),
  },
  {
    id: "openai:gpt-6.2-sol",
    provider: "openai",
    name: "GPT-6.2 Sol",
    role: "mid",
    inputPerM: 2,
    outputPerM: 10,
    cachedInputPerM: 0.1,
    cacheWritePerM: 2.5,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Short-context standard rate (≤272k input tokens)",
    pricingNote: "Mid-tier workhorse. Batch $1/$5; 30m cache write $2.50/M.",
    tierByTask: tiers(2),
  },
  {
    id: "openai:gpt-6-luna",
    provider: "openai",
    name: "GPT-6 Luna",
    role: "small",
    inputPerM: 0.1,
    outputPerM: 0.5,
    cachedInputPerM: 0.01,
    cacheWritePerM: 0.125,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Short-context standard rate (≤272k input tokens)",
    pricingNote: "Smallest GPT-6 tier. Batch $0.05/$0.25; cache read $0.01/M.",
    tierByTask: tiers(3),
  },

  // Anthropic — pricing checked 2026-12-21.
  {
    id: "anthropic:claude-opus-5.5",
    provider: "anthropic",
    name: "Claude Opus 5.5",
    role: "flagship",
    inputPerM: 4,
    outputPerM: 20,
    cachedInputPerM: 0.2,
    cacheWritePerM: 5,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Standard API price",
    pricingNote: "Cache read 0.05× input; 5m cache write $5/M; batch $2/$10.",
    tierByTask: tiers(1),
  },
  {
    id: "anthropic:claude-sonnet-5.5",
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    role: "mid",
    inputPerM: 2,
    outputPerM: 10,
    cachedInputPerM: 0.1,
    cacheWritePerM: 2.5,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Standard API price",
    pricingNote: "Cache read 0.05× input; 5m cache write $2.50/M; batch $1/$5.",
    tierByTask: tiers(2),
  },
  {
    id: "anthropic:claude-haiku-5.5",
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    role: "small",
    inputPerM: 0.1,
    outputPerM: 0.5,
    cachedInputPerM: 0.01,
    cacheWritePerM: 0.125,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Prompts up to 100k tokens (over 100k is $0.50/$2.50)",
    pricingNote: "Smallest Claude tier; cache read $0.01/M; batch $0.05/$0.25.",
    tierByTask: tiers(3, { classification: 2, summarization: 2 }),
  },

  // Google Gemini — pricing checked 2026-12-21.
  {
    id: "google:gemini-4-carbon",
    provider: "google",
    name: "Gemini 4 Carbon",
    role: "flagship",
    inputPerM: 4,
    outputPerM: 20,
    cachedInputPerM: 0.2,
    cacheWritePerM: null,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Standard paid tier",
    pricingNote: "Implicit caching only; batch $2/$10; paid tier only (no free tier).",
    tierByTask: tiers(1),
  },
  {
    id: "google:gemini-4-neon",
    provider: "google",
    name: "Gemini 4 Neon",
    role: "mid",
    inputPerM: 3,
    outputPerM: 15,
    cachedInputPerM: 0.15,
    cacheWritePerM: null,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Standard paid tier",
    pricingNote: "Implicit caching only; batch $1.50/$7.50.",
    tierByTask: tiers(2),
  },
  {
    id: "google:gemini-3.5-flash-lite",
    provider: "google",
    name: "Gemini 3.5 Flash-Lite",
    role: "small",
    inputPerM: 0.3,
    outputPerM: 2.5,
    cachedInputPerM: 0.03,
    cacheWritePerM: null,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Standard paid tier (free tier exists with lower limits)",
    pricingNote: "Cached input $0.03/M plus $1/M-token/hour storage fee excluded from estimate.",
    tierByTask: tiers(3, { classification: 2, summarization: 2 }),
  },

  // Mistral — pricing checked 2026-12-21.
  {
    id: "mistral:mistral-large-4",
    provider: "mistral",
    name: "Mistral Large 4",
    role: "flagship",
    inputPerM: 0.7,
    outputPerM: 2.1,
    cachedInputPerM: 0.07,
    cacheWritePerM: null,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Standard global endpoint (EU +10%)",
    pricingNote: "Mistral's flagship at $0.70/$2.10; cached input $0.07/M; batch 50% off.",
    tierByTask: tiers(2),
  },
  {
    id: "mistral:mistral-5-flash",
    provider: "mistral",
    name: "Mistral 5 Flash",
    role: "mid",
    inputPerM: 0.21,
    outputPerM: 0.6,
    cachedInputPerM: 0.025,
    cacheWritePerM: null,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Standard global endpoint",
    pricingNote: "Low-cost mid-tier; cached input $0.025/M; batch 50% off.",
    tierByTask: tiers(2, { code: 3, agentic: 3 }),
  },
  {
    id: "mistral:mistral-5-nano",
    provider: "mistral",
    name: "Mistral 5 Nano",
    role: "small",
    inputPerM: 0.105,
    outputPerM: 0.3,
    cachedInputPerM: 0.0125,
    cacheWritePerM: null,
    batchDiscount: 0.5,
    supportsCache: true,
    supportsBatch: true,
    contextNote: "Standard global endpoint",
    pricingNote: "Smallest Mistral tier; cached input $0.0125/M; batch 50% off.",
    tierByTask: tiers(3),
  },

  // DeepSeek — pricing checked 2026-12-21. Using conservative peak rates; batch API not listed.
  {
    id: "deepseek:deepseek-v4-pro",
    provider: "deepseek",
    name: "DeepSeek V4 Pro",
    role: "flagship",
    inputPerM: 1.32,
    outputPerM: 3.96,
    cachedInputPerM: 0.044,
    cacheWritePerM: null,
    batchDiscount: 0,
    supportsCache: true,
    supportsBatch: false,
    contextNote: "1M context; peak-hour rate (off-peak is 50% lower)",
    pricingNote:
      "Peak input $1.32 / cache hit $0.044 / output $3.96; off-peak $0.66/$0.022/$1.98. We use peak conservatively.",
    tierByTask: tiers(2),
  },
  {
    id: "deepseek:deepseek-flash",
    provider: "deepseek",
    name: "DeepSeek Flash",
    role: "small",
    inputPerM: 0.3,
    outputPerM: 1.2,
    cachedInputPerM: 0.006,
    cacheWritePerM: null,
    batchDiscount: 0,
    supportsCache: true,
    supportsBatch: false,
    contextNote: "1M context; peak-hour rate (off-peak is 50% lower)",
    pricingNote:
      "Peak input $0.30 / cache hit $0.006 / output $1.20; off-peak $0.15/$0.003/$0.60. DeepSeek publishes only two price tiers.",
    tierByTask: tiers(3),
  },

  // Groq — open-weight models served on GroqCloud; pricing checked 2026-12-21.
  {
    id: "groq:qwen3.8-27b",
    provider: "groq",
    name: "Qwen3.8 27B (Groq)",
    role: "flagship",
    inputPerM: 0.8,
    outputPerM: 4,
    cachedInputPerM: null,
    cacheWritePerM: null,
    batchDiscount: 0,
    supportsCache: false,
    supportsBatch: false,
    contextNote: "GroqCloud production model",
    pricingNote: "Open-weight flagship on Groq; no public prompt-cache or batch discount listed.",
    tierByTask: tiers(2),
  },
  {
    id: "groq:gpt-oss-120b",
    provider: "groq",
    name: "GPT-OSS 120B (Groq)",
    role: "mid",
    inputPerM: 0.33,
    outputPerM: 0.71,
    cachedInputPerM: null,
    cacheWritePerM: null,
    batchDiscount: 0,
    supportsCache: false,
    supportsBatch: false,
    contextNote: "GroqCloud production model",
    pricingNote: "Open-weight 120B; no public prompt-cache or batch discount listed.",
    tierByTask: tiers(2),
  },
  {
    id: "groq:gpt-oss-20b",
    provider: "groq",
    name: "GPT-OSS 20B (Groq)",
    role: "small",
    inputPerM: 0.17,
    outputPerM: 0.36,
    cachedInputPerM: null,
    cacheWritePerM: null,
    batchDiscount: 0,
    supportsCache: false,
    supportsBatch: false,
    contextNote: "GroqCloud production model",
    pricingNote: "Small open-weight model; no public prompt-cache or batch discount listed.",
    tierByTask: tiers(3),
  },
];

// Add the provider pricing URL to every model so the UI/docs have one source of truth.
export const MODELS: ModelInfo[] = SEEDS.map((seed) => ({
  ...seed,
  sourceUrl: PRICING_PAGES[seed.provider],
}));

export const MODEL_MAP: Map<string, ModelInfo> = new Map(
  MODELS.map((model) => [model.id, model]),
);

export const MODEL_IDS = MODELS.map((model) => model.id);

export function getModel(modelId: string): ModelInfo {
  const model = MODEL_MAP.get(modelId);
  if (!model) {
    throw new Error(`Unknown model id: ${modelId}`);
  }
  return model;
}

export function modelExists(modelId: string): boolean {
  return MODEL_MAP.has(modelId);
}

export function providerLabel(provider: ProviderId): string {
  return PROVIDER_LABELS[provider];
}

export function modelRoleLabel(role: ModelInfo["role"]): string {
  if (role === "flagship") return "Flagship";
  if (role === "mid") return "Mid-tier";
  return "Smallest";
}

export const MODELS_BY_PROVIDER: Array<{
  provider: ProviderId;
  label: string;
  models: ModelInfo[];
}> = PROVIDERS.map((provider) => ({
  provider,
  label: PROVIDER_LABELS[provider],
  models: MODELS.filter((model) => model.provider === provider),
}));
