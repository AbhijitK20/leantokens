import { MODEL_LIST } from "./order";
import { getModel } from "./models";
import { formatUsd, tierLabel } from "./format";
import {
  PROVIDER_LABELS,
  QUALITY_LABELS,
  TASK_LABELS,
  type AuditReport,
  type LeverBreakdown,
  type LineResult,
  type ModelInfo,
  type ReportTotals,
  type SavingsBucket,
  type TopOption,
  type WorkloadLineInput,
} from "./types";

export const PRICING_CHECKED_AT = "2026-12-21";
export const METERLINE_DISCOUNT_RATE = 0.2;

/** Quality requirement → highest tier number (1 best, 3 smallest) allowed. */
export const QUALITY_MAX_TIER = {
  frontier: 1,
  balanced: 2,
  cheapest: 3,
} as const;

/**
 * Assumed share of requests simple enough to send to a small model.
 * These are planning assumptions, not measured facts; they are shown in the
 * UI and tunable in one place so the engine stays deterministic.
 */
export const EASY_SHARE_BY_TASK = {
  chat: 0.25,
  classification: 0.7,
  summarization: 0.45,
  code: 0.15,
  rag: 0.35,
  agentic: 0.1,
} as const;

const MODEL_INDEX = new Map(MODEL_LIST.map((model, index) => [model.id, index]));
const EPSILON = 1e-9;

function orderedModels(): ModelInfo[] {
  return MODEL_LIST;
}

/** Baseline monthly cost at list price, with no caching, batching or routing. */
export function baselineMonthlyCost(
  model: ModelInfo,
  line: WorkloadLineInput,
): number {
  const input = (line.avgInputTokens * model.inputPerM) / 1_000_000;
  const output = (line.avgOutputTokens * model.outputPerM) / 1_000_000;
  return (input + output) * line.requestsPerMonth;
}

/**
 * Per-request cost after caching and batching for a given model.
 * Used for the routing step so the routed traffic gets its own cache/batch
 * treatment instead of being discounted twice with the primary model.
 */
export function effectivePerRequestCost(
  model: ModelInfo,
  line: WorkloadLineInput,
): number {
  const cacheShare =
    model.supportsCache && model.cachedInputPerM != null
      ? Math.min(1, Math.max(0, line.cacheableShare))
      : 0;
  const cachedRate = model.cachedInputPerM ?? model.inputPerM;
  const inputCostPerRequest =
    line.avgInputTokens *
    ((1 - cacheShare) * model.inputPerM + cacheShare * cachedRate) /
    1_000_000;
  const outputCostPerRequest =
    (line.avgOutputTokens * model.outputPerM) / 1_000_000;
  const base = inputCostPerRequest + outputCostPerRequest;
  const batchFactor = model.supportsBatch
    ? 1 - Math.min(1, Math.max(0, line.batchableShare)) * model.batchDiscount
    : 1;
  return base * batchFactor;
}

function eligibleModels(line: WorkloadLineInput): ModelInfo[] {
  const maxTier = QUALITY_MAX_TIER[line.qualityRequirement];
  return orderedModels().filter(
    (model) => model.tierByTask[line.taskType] <= maxTier,
  );
}

function sortByBaseline(
  models: ModelInfo[],
  line: WorkloadLineInput,
): ModelInfo[] {
  return [...models].sort((a, b) => {
    const delta = baselineMonthlyCost(a, line) - baselineMonthlyCost(b, line);
    if (Math.abs(delta) > EPSILON) return delta;
    return (MODEL_INDEX.get(a.id) ?? 0) - (MODEL_INDEX.get(b.id) ?? 0);
  });
}

function pickRecommended(
  line: WorkloadLineInput,
  eligible: ModelInfo[],
): ModelInfo {
  const current = getModel(line.modelId);
  const sorted = sortByBaseline(eligible, line);
  const cheapest = sorted[0];
  const currentEligible = eligible.find((model) => model.id === current.id);
  if (
    currentEligible &&
    baselineMonthlyCost(current, line) <=
      baselineMonthlyCost(cheapest, line) + EPSILON
  ) {
    return current;
  }
  return cheapest;
}

function buildReason(
  line: WorkloadLineInput,
  current: ModelInfo,
  recommended: ModelInfo,
  downgradeUsd: number,
  optimizedSavingsUsd: number,
): { reason: string; upgradeRequired: boolean } {
  const task = TASK_LABELS[line.taskType].toLowerCase();
  const requirement = QUALITY_LABELS[line.qualityRequirement];
  const upgradeRequired = downgradeUsd < -1e-6;

  if (recommended.id === current.id) {
    if (optimizedSavingsUsd > 0.01) {
      return {
        reason: `${current.name} is already the cheapest model that meets “${requirement}” for ${task}; the remaining savings come from pricing levers rather than a model switch.`,
        upgradeRequired: false,
      };
    }
    return {
      reason: `${current.name} is already the cheapest option that meets “${requirement}” for ${task}, and your workload leaves little room for caching, batch or routing savings.`,
      upgradeRequired: false,
    };
  }

  if (upgradeRequired) {
    return {
      reason: `Your current ${current.name} sits below the “${requirement}” bar for ${task}; the cheapest model that clears it is ${recommended.name}, which adds ${formatUsd(-downgradeUsd)}/month before pricing levers.`,
      upgradeRequired: true,
    };
  }

  return {
    reason: `${recommended.name} (${tierLabel(recommended.tierByTask[line.taskType])} tier) is the cheapest model that meets “${requirement}” for ${task}: switching from ${current.name} saves ${formatUsd(downgradeUsd)}/month before pricing levers.`,
    upgradeRequired: false,
  };
}

function buildTopOptions(
  line: WorkloadLineInput,
  eligible: ModelInfo[],
  recommended: ModelInfo,
): TopOption[] {
  const current = getModel(line.modelId);
  const currentBaseline = baselineMonthlyCost(current, line);
  const recBaseline = baselineMonthlyCost(recommended, line);
  const others = sortByBaseline(
    eligible.filter((model) => model.id !== recommended.id),
    line,
  );
  const options = [recommended, ...others].slice(0, 3);

  return options.map((model) => {
    const baseline = baselineMonthlyCost(model, line);
    const isRecommended = model.id === recommended.id;
    const delta = baseline - recBaseline;
    let reason: string;
    if (isRecommended) {
      if (model.id === current.id) {
        reason = "Your current model is the cheapest option that clears this quality bar.";
      } else if (delta < -1e-6) {
        reason = "Cheapest option that clears your quality bar.";
      } else {
        reason = "Recommended: lowest list-price model that clears your quality bar.";
      }
    } else if (model.tierByTask[line.taskType] < recommended.tierByTask[line.taskType]) {
      reason = `Higher quality tier; costs ${formatUsd(delta)}/month more at list price.`;
    } else if (model.tierByTask[line.taskType] === recommended.tierByTask[line.taskType]) {
      reason = `Same quality tier; costs ${formatUsd(delta)}/month more at list price.`;
    } else {
      reason = `Lower cost tier; costs ${formatUsd(delta)}/month more at list price.`;
    }
    return {
      modelId: model.id,
      modelName: model.name,
      provider: model.provider,
      providerLabel: PROVIDER_LABELS[model.provider],
      role: model.role,
      tier: model.tierByTask[line.taskType],
      baselineMonthlyUsd: baseline,
      deltaVsCurrentUsd: baseline - currentBaseline,
      reason,
      isRecommended,
    };
  });
}

export function optimizeLine(input: WorkloadLineInput, index: number): LineResult {
  const line = { ...input };
  const current = getModel(line.modelId);
  const requests = line.requestsPerMonth;
  const currentMonthlyUsd = baselineMonthlyCost(current, line);
  const eligible = eligibleModels(line);
  const recommended = pickRecommended(line, eligible);
  const recommendedBaselineMonthlyUsd = baselineMonthlyCost(recommended, line);

  // Lever 1 — model downgrade (or upgrade if the current model misses the bar).
  const downgradeUsd = currentMonthlyUsd - recommendedBaselineMonthlyUsd;
  let remaining = recommendedBaselineMonthlyUsd;

  // Lever 2 — prompt caching on the recommended model.
  const cacheShare =
    recommended.supportsCache && recommended.cachedInputPerM != null
      ? Math.min(1, Math.max(0, line.cacheableShare))
      : 0;
  const cachingUsd =
    cacheShare > 0 && recommended.cachedInputPerM != null
      ? (requests *
          line.avgInputTokens *
          cacheShare *
          Math.max(0, recommended.inputPerM - recommended.cachedInputPerM)) /
        1_000_000
      : 0;
  remaining -= cachingUsd;

  // Lever 3 — batch pricing on the share that can wait up to 24 hours.
  const batchShare = recommended.supportsBatch
    ? Math.min(1, Math.max(0, line.batchableShare))
    : 0;
  const batchUsd = recommended.supportsBatch
    ? remaining * batchShare * recommended.batchDiscount
    : 0;
  remaining -= batchUsd;

  // Lever 4 — routing easy requests to a small model. Disabled when the user
  // requires frontier quality or when the recommendation is already a small model.
  const routingEligible =
    line.qualityRequirement !== "frontier" && recommended.role !== "small";
  const easyShare = routingEligible ? EASY_SHARE_BY_TASK[line.taskType] : 0;
  let easyModelId: string | null = null;
  let easyModelName: string | null = null;
  const primaryEffective = effectivePerRequestCost(recommended, line);
  let optimizedMonthlyUsd = remaining;
  let routingUsd = 0;

  if (easyShare > 0) {
    const smallCandidates = orderedModels()
      .filter(
        (model) =>
          model.role === "small" &&
          model.id !== recommended.id &&
          model.tierByTask[line.taskType] <= 3,
      )
      .map((model) => ({
        model,
        effective: effectivePerRequestCost(model, line),
      }))
      .sort((a, b) => {
        const delta = a.effective - b.effective;
        if (Math.abs(delta) > EPSILON) return delta;
        return (
          (MODEL_INDEX.get(b.model.id) ?? 0) - (MODEL_INDEX.get(a.model.id) ?? 0)
        );
      });

    const candidate = smallCandidates[0];
    if (candidate && candidate.effective < primaryEffective - EPSILON) {
      easyModelId = candidate.model.id;
      easyModelName = candidate.model.name;
      // We compute routing as the difference between the post-batch cost and
      // the blended effective cost, so the four levers always add up exactly
      // to (current − optimized). No dollar is counted in two levers.
      optimizedMonthlyUsd =
        requests *
        ((1 - easyShare) * primaryEffective + easyShare * candidate.effective);
      routingUsd = remaining - optimizedMonthlyUsd;
    }
  }

  const levers: LeverBreakdown = {
    downgradeUsd,
    cachingUsd,
    batchUsd,
    routingUsd,
  };
  const monthlySavingsUsd = currentMonthlyUsd - optimizedMonthlyUsd;
  const { reason, upgradeRequired } = buildReason(
    line,
    current,
    recommended,
    downgradeUsd,
    monthlySavingsUsd,
  );

  return {
    id: line.id?.trim() || `line-${index + 1}`,
    name: line.name,
    currentModelId: current.id,
    recommendedModelId: recommended.id,
    currentModelName: current.name,
    recommendedModelName: recommended.name,
    currentProvider: current.provider,
    recommendedProvider: recommended.provider,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    cacheableShare: line.cacheableShare,
    batchableShare: line.batchableShare,
    currentMonthlyUsd,
    recommendedBaselineMonthlyUsd,
    optimizedMonthlyUsd,
    monthlySavingsUsd,
    levers,
    recommendedTier: recommended.tierByTask[line.taskType],
    easyShare,
    easyModelId,
    easyModelName,
    upgradeRequired,
    topOptions: buildTopOptions(line, eligible, recommended),
    reason,
  };
}

function bucketForSavings(monthlySavingsUsd: number): SavingsBucket {
  if (monthlySavingsUsd > 1000) return "high";
  if (monthlySavingsUsd < 50) return "low";
  return "moderate";
}

export function runAudit(
  lines: WorkloadLineInput[],
  options: { now?: Date } = {},
): AuditReport {
  if (lines.length === 0) {
    throw new Error("At least one workload line is required");
  }
  const results = lines.map((line, index) => optimizeLine(line, index));

  const currentMonthlyUsd = results.reduce(
    (sum, line) => sum + line.currentMonthlyUsd,
    0,
  );
  const optimizedMonthlyUsd = results.reduce(
    (sum, line) => sum + line.optimizedMonthlyUsd,
    0,
  );
  const monthlySavingsUsd = currentMonthlyUsd - optimizedMonthlyUsd;
  const annualSavingsUsd = monthlySavingsUsd * 12;
  const levers: LeverBreakdown = {
    downgradeUsd: results.reduce((sum, line) => sum + line.levers.downgradeUsd, 0),
    cachingUsd: results.reduce((sum, line) => sum + line.levers.cachingUsd, 0),
    batchUsd: results.reduce((sum, line) => sum + line.levers.batchUsd, 0),
    routingUsd: results.reduce((sum, line) => sum + line.levers.routingUsd, 0),
  };
  const extraMonthlyUsd = optimizedMonthlyUsd * METERLINE_DISCOUNT_RATE;
  const withMeterlineMonthlyUsd = optimizedMonthlyUsd - extraMonthlyUsd;
  const withMeterlineMonthlySavingsUsd =
    currentMonthlyUsd - withMeterlineMonthlyUsd;

  const totals: ReportTotals = {
    currentMonthlyUsd,
    optimizedMonthlyUsd,
    monthlySavingsUsd,
    annualSavingsUsd,
    savingsRate:
      currentMonthlyUsd > 0 ? monthlySavingsUsd / currentMonthlyUsd : 0,
    bucket: bucketForSavings(monthlySavingsUsd),
    levers,
    meterline: {
      discountRate: METERLINE_DISCOUNT_RATE,
      extraMonthlyUsd,
      withMeterlineMonthlyUsd,
      withMeterlineMonthlySavingsUsd,
      withMeterlineAnnualSavingsUsd: withMeterlineMonthlySavingsUsd * 12,
    },
  };

  return {
    version: 1,
    generatedAt: (options.now ?? new Date()).toISOString(),
    pricingCheckedAt: PRICING_CHECKED_AT,
    lineCount: results.length,
    lines: results,
    totals,
  };
}
