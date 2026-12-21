import type { ModelRole, QualityTier } from "./types";

export function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

/**
 * Formats USD. Values under $100 show cents by default; larger values are
 * rounded to whole dollars so headline numbers stay readable.
 */
export function formatUsd(
  value: number,
  options: { cents?: boolean } = {},
): string {
  const safe = Number.isFinite(value) ? normalizeZero(value) : 0;
  const abs = Math.abs(safe);
  const fractionDigits = options.cents ?? abs < 100 ? 2 : 0;
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(abs);
  return safe < 0 ? `-${formatted}` : formatted;
}

export function formatSignedUsd(value: number, options: { cents?: boolean } = {}): string {
  const safe = Number.isFinite(value) ? normalizeZero(value) : 0;
  if (safe === 0) return formatUsd(0, options);
  return `${safe > 0 ? "+" : "-"}${formatUsd(Math.abs(safe), options)}`;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function formatPercent(
  fraction: number,
  options: { digits?: number } = {},
): string {
  if (!Number.isFinite(fraction)) return "0%";
  const digits = options.digits ?? 0;
  return `${(fraction * 100).toFixed(digits)}%`;
}

export function tierLabel(tier: QualityTier): string {
  if (tier === 1) return "Frontier";
  if (tier === 2) return "Production";
  return "Economy";
}

export function roleLabel(role: ModelRole): string {
  if (role === "flagship") return "Flagship";
  if (role === "mid") return "Mid-tier";
  return "Smallest";
}
