export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
] as const;

export type ProviderId = (typeof PROVIDERS)[number];

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarization",
  "code",
  "rag",
  "agentic",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "frontier",
  "balanced",
  "cheapest",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export type QualityTier = 1 | 2 | 3;
export type ModelRole = "flagship" | "mid" | "small";

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq (open-weight)",
};

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat assistant",
  classification: "Classification / extraction",
  summarization: "Summarisation",
  code: "Code generation",
  rag: "RAG / Q&A",
  agentic: "Agentic / multi-step",
};

export const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  balanced: "Good enough is fine",
  cheapest: "Cheapest that works",
};

export const QUALITY_HINTS: Record<QualityRequirement, string> = {
  frontier: "Only frontier-grade models are eligible. No downgrade or routing to small models.",
  balanced: "Allows production-grade mid-tier models. Easy requests can be routed to a small model.",
  cheapest: "Picks the lowest list-price model that fits the task. Usually already the smallest tier.",
};

export interface WorkloadLineInput {
  id?: string;
  name: string;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  cacheableShare: number;
  batchableShare: number;
}

export interface ModelInfo {
  id: string;
  provider: ProviderId;
  name: string;
  role: ModelRole;
  inputPerM: number;
  outputPerM: number;
  cachedInputPerM: number | null;
  cacheWritePerM: number | null;
  batchDiscount: number;
  supportsCache: boolean;
  supportsBatch: boolean;
  contextNote: string;
  pricingNote: string;
  sourceUrl: string;
  tierByTask: Record<TaskType, QualityTier>;
}

export interface LeverBreakdown {
  downgradeUsd: number;
  cachingUsd: number;
  batchUsd: number;
  routingUsd: number;
}

export interface TopOption {
  modelId: string;
  modelName: string;
  provider: ProviderId;
  providerLabel: string;
  role: ModelRole;
  tier: QualityTier;
  baselineMonthlyUsd: number;
  deltaVsCurrentUsd: number;
  reason: string;
  isRecommended: boolean;
}

export interface LineResult {
  id: string;
  name: string;
  currentModelId: string;
  recommendedModelId: string;
  currentModelName: string;
  recommendedModelName: string;
  currentProvider: ProviderId;
  recommendedProvider: ProviderId;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  cacheableShare: number;
  batchableShare: number;
  currentMonthlyUsd: number;
  recommendedBaselineMonthlyUsd: number;
  optimizedMonthlyUsd: number;
  monthlySavingsUsd: number;
  levers: LeverBreakdown;
  recommendedTier: QualityTier;
  easyShare: number;
  easyModelId: string | null;
  easyModelName: string | null;
  upgradeRequired: boolean;
  topOptions: TopOption[];
  reason: string;
}

export type SavingsBucket = "high" | "moderate" | "low";

export interface ReportTotals {
  currentMonthlyUsd: number;
  optimizedMonthlyUsd: number;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
  savingsRate: number;
  bucket: SavingsBucket;
  levers: LeverBreakdown;
  meterline: {
    discountRate: number;
    extraMonthlyUsd: number;
    withMeterlineMonthlyUsd: number;
    withMeterlineMonthlySavingsUsd: number;
    withMeterlineAnnualSavingsUsd: number;
  };
}

export interface AuditReport {
  version: 1;
  generatedAt: string;
  pricingCheckedAt: string;
  lineCount: number;
  lines: LineResult[];
  totals: ReportTotals;
}

export interface LeadInput {
  slug: string;
  email: string;
  company?: string;
  role?: string;
  spendBand?: string;
  intent: "report" | "capacity_call" | "price_alert";
  wantsCall: boolean;
  website?: string;
}
