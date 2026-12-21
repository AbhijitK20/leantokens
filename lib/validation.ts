import { z } from "zod";
import { modelExists } from "./models";
import {
  MAX_INTAKE_CHARS,
  MAX_INTAKE_LINES,
  MAX_LINES,
  MIN_INTAKE_CHARS,
} from "./limits";
import {
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type WorkloadLineInput,
} from "./types";

export {
  MAX_INTAKE_CHARS,
  MAX_INTAKE_LINES,
  MAX_LINES,
  MIN_INTAKE_CHARS,
};

const modelIdSchema = z
  .string()
  .min(3)
  .max(64)
  .refine(modelExists, "Choose a model from the catalog");

export const workloadLineSchema = z.object({
  id: z.string().trim().min(1).max(48).optional(),
  name: z.string().trim().min(1, "Give this line a short name").max(80),
  modelId: modelIdSchema,
  requestsPerMonth: z
    .number({ error: "Requests must be a number" })
    .int("Requests must be a whole number")
    .min(1, "At least 1 request per month")
    .max(500_000_000, "That volume is outside this free tool's range"),
  avgInputTokens: z
    .number()
    .int("Input tokens must be a whole number")
    .min(1, "At least 1 input token")
    .max(2_000_000, "Input tokens are capped at 2M per request"),
  avgOutputTokens: z
    .number()
    .int("Output tokens must be a whole number")
    .min(1, "At least 1 output token")
    .max(1_000_000, "Output tokens are capped at 1M per request"),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  cacheableShare: z.number().min(0, "Share must be 0–100%").max(1, "Share must be 0–100%"),
  batchableShare: z.number().min(0, "Share must be 0–100%").max(1, "Share must be 0–100%"),
});

export const workloadSchema = z.object({
  lines: z
    .array(workloadLineSchema)
    .min(1, "Add at least one workload line")
    .max(MAX_LINES, `This free audit supports up to ${MAX_LINES} lines`),
});

export const FIELD_NAMES = [
  "name",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "cacheableShare",
  "batchableShare",
] as const;

const inferredFieldSchema = z.enum(FIELD_NAMES);

export const intakeLineSchema = workloadLineSchema.extend({
  inferredFields: z.array(inferredFieldSchema).max(FIELD_NAMES.length),
  note: z.string().max(240).optional().default(""),
});

export const intakeResponseSchema = z.object({
  summary: z.string().trim().min(1).max(320),
  lines: z.array(intakeLineSchema).min(1).max(MAX_INTAKE_LINES),
});

export type IntakeLine = z.infer<typeof intakeLineSchema>;
export type IntakeResponse = z.infer<typeof intakeResponseSchema>;

export const intakeRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(MIN_INTAKE_CHARS, `Describe the workload in at least ${MIN_INTAKE_CHARS} characters`)
    .max(MAX_INTAKE_CHARS, `Keep the description under ${MAX_INTAKE_CHARS} characters`),
});

export const spendBands = [
  "under_500",
  "500_5000",
  "5000_25000",
  "25000_plus",
  "not_sure",
] as const;

export const leadIntents = ["report", "capacity_call", "price_alert"] as const;

export const leadSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{6,24}$/, "Invalid report id"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address")
    .max(254, "Email is too long"),
  company: z.string().trim().max(80).optional(),
  role: z.string().trim().max(80).optional(),
  spendBand: z.enum(spendBands).optional(),
  intent: z.enum(leadIntents).default("report"),
  wantsCall: z.boolean().default(false),
  // Honeypot field: real browsers leave this empty.
  website: z.string().max(200).optional(),
});

export type LeadParsed = z.infer<typeof leadSchema>;

export function toWorkloadLines(
  lines: Array<z.infer<typeof workloadLineSchema>>,
): WorkloadLineInput[] {
  return lines.map((line) => ({
    id: line.id,
    name: line.name,
    modelId: line.modelId,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    cacheableShare: line.cacheableShare,
    batchableShare: line.batchableShare,
  }));
}

export function flattenIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length ? `${issue.path.join(".")}: ` : "";
    return `${path}${issue.message}`;
  });
}

export function parseWorkload(input: unknown):
  | { ok: true; lines: WorkloadLineInput[] }
  | { ok: false; errors: string[] } {
  const parsed = workloadSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: flattenIssues(parsed.error) };
  }
  return { ok: true, lines: toWorkloadLines(parsed.data.lines) };
}

export function parseIntakeObject(input: unknown):
  | { ok: true; data: IntakeResponse }
  | { ok: false; error: string } {
  const parsed = intakeResponseSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const where = first?.path.length ? ` (${first.path.join(".")})` : "";
    return {
      ok: false,
      error: `The intake response did not match the workload schema${where}: ${
        first?.message ?? "invalid shape"
      }`,
    };
  }
  // Deduplicate inferred field names and drop "name" if the line name is fine.
  const lines = parsed.data.lines.map((line) => ({
    ...line,
    inferredFields: Array.from(new Set(line.inferredFields)),
  }));
  return { ok: true, data: { ...parsed.data, lines } };
}

/**
 * JSON from an LLM arrives as a string. Tolerate a fenced code block and
 * accidental prose around one JSON object; then run the strict Zod schema.
 */
export function parseIntakeJson(raw: string):
  | { ok: true; data: IntakeResponse }
  | { ok: false; error: string } {
  let text = raw.trim();
  const fence = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fence) text = fence[1].trim();
  if (!text.startsWith("{")) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end <= start) {
      return { ok: false, error: "The intake response was not JSON." };
    }
    text = text.slice(start, end + 1);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "The intake response contained invalid JSON." };
  }
  return parseIntakeObject(parsed);
}

export const providerEnum = z.enum(PROVIDERS);
