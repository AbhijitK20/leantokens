import type { WorkloadLineInput } from "./types";

export const SAMPLE_DESCRIPTION =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

/**
 * Deterministic demo workload used by /sample and the "load sample numbers"
 * affordance. It is intentionally a clearly labelled example, not a customer.
 */
export const DEMO_LINES: WorkloadLineInput[] = [
  {
    id: "demo-support",
    name: "Support assistant",
    modelId: "openai:gpt-6.3-astra",
    requestsPerMonth: 60_000,
    avgInputTokens: 1_800,
    avgOutputTokens: 420,
    taskType: "chat",
    qualityRequirement: "balanced",
    cacheableShare: 0.55,
    batchableShare: 0.15,
  },
  {
    id: "demo-tagging",
    name: "Nightly ticket tagging",
    modelId: "openai:gpt-6.2-sol",
    requestsPerMonth: 200_000,
    avgInputTokens: 700,
    avgOutputTokens: 80,
    taskType: "classification",
    qualityRequirement: "cheapest",
    cacheableShare: 0.2,
    batchableShare: 1,
  },
];
