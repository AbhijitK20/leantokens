import { neon } from "@neondatabase/serverless";
import { customAlphabet } from "nanoid";
import { memoryRateLimit, type RateLimitDecision } from "./rate-limit";
import type { AuditReport, LeadInput } from "./types";

type NeonSql = ReturnType<typeof neon>;

interface MemoryStore {
  reports: Map<string, AuditReport>;
  leads: Array<LeadInput & { createdAt: string }>;
  rate: Map<string, { windowStartMs: number; count: number }>;
  spend: Map<string, { requests: number; reservedUsd: number; inputTokens: number; outputTokens: number }>;
}

const globalKey = "__leantokens_memory_store__";
const globalStore = globalThis as typeof globalThis & {
  [globalKey]?: MemoryStore;
};

function memory(): MemoryStore {
  if (!globalStore[globalKey]) {
    globalStore[globalKey] = {
      reports: new Map(),
      leads: [],
      rate: new Map(),
      spend: new Map(),
    };
  }
  return globalStore[globalKey];
}

let cachedSql: NeonSql | null | undefined;
let schemaPromise: Promise<void> | undefined;

function getSql(): NeonSql | null {
  if (cachedSql !== undefined) return cachedSql;
  const url = process.env.DATABASE_URL;
  cachedSql = url ? neon(url) : null;
  return cachedSql;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function databaseMode(): "neon" | "memory" {
  return isDatabaseConfigured() ? "neon" : "memory";
}

async function ensureSchema(sql: NeonSql): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS reports (
          slug TEXT PRIMARY KEY,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          payload JSONB NOT NULL,
          current_monthly_usd DOUBLE PRECISION NOT NULL,
          optimized_monthly_usd DOUBLE PRECISION NOT NULL,
          monthly_savings_usd DOUBLE PRECISION NOT NULL,
          annual_savings_usd DOUBLE PRECISION NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS leads (
          id BIGSERIAL PRIMARY KEY,
          report_slug TEXT NOT NULL REFERENCES reports(slug) ON DELETE CASCADE,
          email TEXT NOT NULL,
          company TEXT,
          role TEXT,
          spend_band TEXT,
          intent TEXT NOT NULL DEFAULT 'report',
          wants_call BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS leads_report_slug_idx ON leads(report_slug)
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS llm_spend (
          day DATE PRIMARY KEY,
          requests INTEGER NOT NULL DEFAULT 0,
          input_tokens BIGINT NOT NULL DEFAULT 0,
          output_tokens BIGINT NOT NULL DEFAULT 0,
          reserved_usd DOUBLE PRECISION NOT NULL DEFAULT 0
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS rate_limits (
          bucket TEXT PRIMARY KEY,
          window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          count INTEGER NOT NULL DEFAULT 0
        )
      `;
    })().catch((error) => {
      schemaPromise = undefined;
      throw error;
    });
  }
  return schemaPromise;
}

const slugAlphabet = customAlphabet(
  "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ",
  10,
);

export function newReportSlug(): string {
  return slugAlphabet();
}

export function isValidSlug(slug: string): boolean {
  return /^[A-Za-z0-9_-]{6,24}$/.test(slug);
}

export async function saveReport(slug: string, report: AuditReport): Promise<void> {
  const sql = getSql();
  if (!sql) {
    memory().reports.set(slug, report);
    return;
  }
  await ensureSchema(sql);
  await sql`
    INSERT INTO reports (
      slug, payload, current_monthly_usd, optimized_monthly_usd,
      monthly_savings_usd, annual_savings_usd
    ) VALUES (
      ${slug}, ${JSON.stringify(report)}::jsonb,
      ${report.totals.currentMonthlyUsd}, ${report.totals.optimizedMonthlyUsd},
      ${report.totals.monthlySavingsUsd}, ${report.totals.annualSavingsUsd}
    )
  `;
}

export async function getReportBySlug(slug: string): Promise<AuditReport | null> {
  if (!isValidSlug(slug)) return null;
  const sql = getSql();
  if (!sql) {
    return memory().reports.get(slug) ?? null;
  }
  await ensureSchema(sql);
  const rows = (await sql`
    SELECT payload FROM reports WHERE slug = ${slug} LIMIT 1
  `) as Array<{ payload: unknown }>;
  const row = rows[0];
  if (!row) return null;
  if (typeof row.payload === "string") {
    try {
      return JSON.parse(row.payload) as AuditReport;
    } catch {
      return null;
    }
  }
  return row.payload as AuditReport;
}

export async function reportExists(slug: string): Promise<boolean> {
  if (!isValidSlug(slug)) return false;
  const sql = getSql();
  if (!sql) return memory().reports.has(slug);
  await ensureSchema(sql);
  const rows = (await sql`
    SELECT 1 AS found FROM reports WHERE slug = ${slug} LIMIT 1
  `) as Array<{ found: number }>;
  return rows.length > 0;
}

export interface StoredLeadResult {
  id: string;
  createdAt: string;
}

export async function insertLead(
  lead: Omit<LeadInput, "website">,
): Promise<StoredLeadResult> {
  const sql = getSql();
  const createdAt = new Date().toISOString();
  if (!sql) {
    const store = memory();
    store.leads.push({ ...lead, createdAt });
    return { id: String(store.leads.length), createdAt };
  }
  await ensureSchema(sql);
  const rows = (await sql`
    INSERT INTO leads (report_slug, email, company, role, spend_band, intent, wants_call)
    VALUES (
      ${lead.slug}, ${lead.email}, ${lead.company ?? null}, ${lead.role ?? null},
      ${lead.spendBand ?? null}, ${lead.intent}, ${lead.wantsCall}
    )
    RETURNING id, created_at
  `) as Array<{ id: string | number; created_at: string | Date }>;
  const row = rows[0];
  return {
    id: String(row?.id ?? ""),
    createdAt: row?.created_at ? new Date(row.created_at).toISOString() : createdAt,
  };
}

export async function getLeadCountForTests(): Promise<number> {
  const sql = getSql();
  if (!sql) return memory().leads.length;
  await ensureSchema(sql);
  const rows = (await sql`SELECT COUNT(*)::int AS count FROM leads`) as Array<{
    count: number;
  }>;
  return rows[0]?.count ?? 0;
}

/* ------------------------------------------------------------------ */
/* LLM spend cap                                                       */
/* ------------------------------------------------------------------ */

export const HARD_DAILY_LLM_CAP_USD = 5;
/** Worst-case reservation per intake call; 500 calls/day max at $0.01 each. */
export const LLM_RESERVE_USD_PER_CALL = 0.01;

export function dailyBudgetUsd(): number {
  const raw = Number(process.env.DAILY_LLM_BUDGET_USD ?? HARD_DAILY_LLM_CAP_USD);
  if (!Number.isFinite(raw) || raw <= 0) return HARD_DAILY_LLM_CAP_USD;
  // Never allow an env var to raise the hard cap above $5.
  return Math.min(HARD_DAILY_LLM_CAP_USD, raw);
}

export function utcDay(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export interface BudgetReservation {
  allowed: boolean;
  spentUsd: number;
  remainingUsd: number;
}

/**
 * Atomically reserves worst-case spend before calling Gemini. If the day's
 * budget would be exceeded the reservation is refused. We intentionally never
 * release a reservation after a failed call: a failed request may still be
 * billable, and conservative accounting keeps the $5 cap truly hard.
 */
export async function reserveLlmBudget(
  now: Date = new Date(),
): Promise<BudgetReservation> {
  const day = utcDay(now);
  const reserve = LLM_RESERVE_USD_PER_CALL;
  const cap = dailyBudgetUsd();
  const sql = getSql();
  if (!sql) {
    const store = memory();
    const current = store.spend.get(day) ?? {
      requests: 0,
      reservedUsd: 0,
      inputTokens: 0,
      outputTokens: 0,
    };
    if (current.reservedUsd + reserve > cap + 1e-9) {
      return {
        allowed: false,
        spentUsd: current.reservedUsd,
        remainingUsd: Math.max(0, cap - current.reservedUsd),
      };
    }
    current.requests += 1;
    current.reservedUsd += reserve;
    store.spend.set(day, current);
    return {
      allowed: true,
      spentUsd: current.reservedUsd,
      remainingUsd: Math.max(0, cap - current.reservedUsd),
    };
  }
  await ensureSchema(sql);
  const rows = (await sql`
    INSERT INTO llm_spend (day, requests, reserved_usd)
    VALUES (${day}::date, 1, ${reserve})
    ON CONFLICT (day) DO UPDATE
      SET requests = llm_spend.requests + 1,
          reserved_usd = llm_spend.reserved_usd + ${reserve}
      WHERE llm_spend.reserved_usd + ${reserve} <= ${cap}
    RETURNING reserved_usd
  `) as Array<{ reserved_usd: number }>;
  if (rows.length === 0) {
    const existing = (await sql`
      SELECT reserved_usd FROM llm_spend WHERE day = ${day}::date LIMIT 1
    `) as Array<{ reserved_usd: number }>;
    const spent = Number(existing[0]?.reserved_usd ?? cap);
    return {
      allowed: false,
      spentUsd: spent,
      remainingUsd: Math.max(0, cap - spent),
    };
  }
  const spent = Number(rows[0]?.reserved_usd ?? reserve);
  return { allowed: true, spentUsd: spent, remainingUsd: Math.max(0, cap - spent) };
}

export async function recordLlmUsage(
  inputTokens: number,
  outputTokens: number,
  now: Date = new Date(),
): Promise<void> {
  const day = utcDay(now);
  const inTok = Math.max(0, Math.round(inputTokens));
  const outTok = Math.max(0, Math.round(outputTokens));
  const sql = getSql();
  if (!sql) {
    const store = memory();
    const current = store.spend.get(day) ?? {
      requests: 0,
      reservedUsd: 0,
      inputTokens: 0,
      outputTokens: 0,
    };
    current.inputTokens += inTok;
    current.outputTokens += outTok;
    store.spend.set(day, current);
    return;
  }
  await ensureSchema(sql);
  await sql`
    INSERT INTO llm_spend (day, input_tokens, output_tokens)
    VALUES (${day}::date, ${inTok}, ${outTok})
    ON CONFLICT (day) DO UPDATE
      SET input_tokens = llm_spend.input_tokens + ${inTok},
          output_tokens = llm_spend.output_tokens + ${outTok}
  `;
}

export async function getLlmSpendForTests(
  now: Date = new Date(),
): Promise<{ requests: number; reservedUsd: number } | null> {
  const day = utcDay(now);
  const sql = getSql();
  if (!sql) {
    const row = memory().spend.get(day);
    return row ? { requests: row.requests, reservedUsd: row.reservedUsd } : null;
  }
  await ensureSchema(sql);
  const rows = (await sql`
    SELECT requests, reserved_usd FROM llm_spend WHERE day = ${day}::date
  `) as Array<{ requests: number; reserved_usd: number }>;
  if (!rows[0]) return null;
  return { requests: Number(rows[0].requests), reservedUsd: Number(rows[0].reserved_usd) };
}

/* ------------------------------------------------------------------ */
/* Rate limiting                                                       */
/* ------------------------------------------------------------------ */

export async function checkRateLimit(
  bucket: string,
  limit: number,
  windowSeconds: number,
  now: Date = new Date(),
): Promise<RateLimitDecision> {
  const sql = getSql();
  if (!sql) {
    const decision = memoryRateLimit(bucket, limit, windowSeconds, now.getTime());
    return decision;
  }
  await ensureSchema(sql);
  const windowMs = windowSeconds * 1000;
  const nowMs = now.getTime();
  const rows = (await sql`
    INSERT INTO rate_limits (bucket, window_start, count)
    VALUES (${bucket}, NOW(), 1)
    ON CONFLICT (bucket) DO UPDATE SET
      count = CASE
        WHEN rate_limits.window_start <= NOW() - (${windowSeconds} * INTERVAL '1 second')
          THEN 1
        ELSE rate_limits.count + 1
      END,
      window_start = CASE
        WHEN rate_limits.window_start <= NOW() - (${windowSeconds} * INTERVAL '1 second')
          THEN NOW()
        ELSE rate_limits.window_start
      END
    RETURNING count, window_start
  `) as Array<{ count: number; window_start: string | Date }>;
  const row = rows[0];
  const count = Number(row?.count ?? 0);
  const windowStartMs = row?.window_start
    ? new Date(row.window_start).getTime()
    : nowMs;
  const allowed = count <= limit;
  const retryAfterSec = allowed
    ? 0
    : Math.max(1, Math.ceil((windowStartMs + windowMs - nowMs) / 1000));
  return {
    allowed,
    remaining: Math.max(0, limit - count),
    retryAfterSec,
  };
}

export async function resetMemoryStoreForTests(): Promise<void> {
  const sql = getSql();
  if (!sql) {
    const store = memory();
    store.reports.clear();
    store.leads = [];
    store.rate.clear();
    store.spend.clear();
  }
  schemaPromise = undefined;
  cachedSql = undefined;
}
