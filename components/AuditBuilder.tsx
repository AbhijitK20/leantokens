"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { MODELS_BY_PROVIDER, modelExists, modelRoleLabel } from "@/lib/models";
import { DEMO_LINES, SAMPLE_DESCRIPTION } from "@/lib/sample";
import {
  MAX_INTAKE_CHARS,
  MAX_LINES,
  MIN_INTAKE_CHARS,
} from "@/lib/limits";
import type { IntakeResponse } from "@/lib/validation";
import { FIELD_NAMES } from "@/lib/validation";
import {
  QUALITY_HINTS,
  QUALITY_LABELS,
  QUALITY_REQUIREMENTS,
  TASK_LABELS,
  TASK_TYPES,
  type AuditReport,
  type QualityRequirement,
  type TaskType,
  type WorkloadLineInput,
} from "@/lib/types";
import { ResultsView } from "./ResultsView";
import {
  AlertIcon,
  CheckIcon,
  PlusIcon,
  ResetIcon,
  SpinnerIcon,
  TrashIcon,
} from "./Icons";

interface DraftLine extends WorkloadLineInput {
  id: string;
  inferredFields: string[];
  note: string;
}

interface ResultState {
  report: AuditReport;
  slug: string;
}

interface PersistedState {
  version: 1;
  mode: "describe" | "manual";
  text: string;
  lines: DraftLine[];
  summary: string;
  fallbackMessage: string;
  result: ResultState | null;
}

const STORAGE_KEY = "leantokens:draft:v1";

function newLineId(): string {
  return `line-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

function createDefaultLine(overrides: Partial<DraftLine> = {}): DraftLine {
  return {
    id: newLineId(),
    name: "New workload line",
    modelId: "openai:gpt-6.2-sol",
    requestsPerMonth: 10_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "balanced",
    cacheableShare: 0,
    batchableShare: 0,
    inferredFields: [],
    note: "",
    ...overrides,
  };
}

function createInitialState(): PersistedState {
  return {
    version: 1,
    mode: "describe",
    text: "",
    lines: [],
    summary: "",
    fallbackMessage: "",
    result: null,
  };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function normalizeDraftLine(raw: unknown): DraftLine | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.modelId !== "string" || !modelExists(value.modelId)) {
    return null;
  }
  const name =
    typeof value.name === "string" && value.name.trim()
      ? value.name.trim().slice(0, 80)
      : "Workload line";
  const taskType =
    typeof value.taskType === "string" &&
    (TASK_TYPES as readonly string[]).includes(value.taskType)
      ? (value.taskType as TaskType)
      : "chat";
  const qualityRequirement =
    typeof value.qualityRequirement === "string" &&
    (QUALITY_REQUIREMENTS as readonly string[]).includes(value.qualityRequirement)
      ? (value.qualityRequirement as QualityRequirement)
      : "balanced";
  const numberOr = (input: unknown, fallback: number): number =>
    typeof input === "number" && Number.isFinite(input) ? input : fallback;
  const inferredFields = Array.isArray(value.inferredFields)
    ? value.inferredFields.filter(
        (field): field is string =>
          typeof field === "string" &&
          (FIELD_NAMES as readonly string[]).includes(field),
      )
    : [];

  return {
    id:
      typeof value.id === "string" && value.id.trim()
        ? value.id.slice(0, 48)
        : newLineId(),
    name,
    modelId: value.modelId,
    requestsPerMonth: Math.max(
      1,
      Math.floor(numberOr(value.requestsPerMonth, 10_000)),
    ),
    avgInputTokens: Math.max(1, Math.floor(numberOr(value.avgInputTokens, 1_000))),
    avgOutputTokens: Math.max(1, Math.floor(numberOr(value.avgOutputTokens, 300))),
    taskType,
    qualityRequirement,
    cacheableShare: clamp01(numberOr(value.cacheableShare, 0)),
    batchableShare: clamp01(numberOr(value.batchableShare, 0)),
    inferredFields,
    note: typeof value.note === "string" ? value.note.slice(0, 240) : "",
  };
}

function normalizeResult(raw: unknown): ResultState | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (
    typeof value.slug !== "string" ||
    !/^[A-Za-z0-9_-]{6,24}$/.test(value.slug)
  ) {
    return null;
  }
  const report = value.report as Partial<AuditReport> | undefined;
  if (
    !report ||
    report.version !== 1 ||
    !Array.isArray(report.lines) ||
    typeof report.totals !== "object" ||
    report.totals === null
  ) {
    return null;
  }
  return { slug: value.slug, report: report as AuditReport };
}

function parsePersisted(raw: string): PersistedState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (parsed.version !== 1) return null;
    const mode = parsed.mode === "manual" ? "manual" : "describe";
    const lines = Array.isArray(parsed.lines)
      ? parsed.lines
          .map(normalizeDraftLine)
          .filter((line): line is DraftLine => line !== null)
          .slice(0, MAX_LINES)
      : [];
    return {
      version: 1,
      mode,
      text: typeof parsed.text === "string" ? parsed.text.slice(0, MAX_INTAKE_CHARS) : "",
      lines,
      summary: typeof parsed.summary === "string" ? parsed.summary.slice(0, 320) : "",
      fallbackMessage:
        typeof parsed.fallbackMessage === "string"
          ? parsed.fallbackMessage.slice(0, 500)
          : "",
      result: normalizeResult(parsed.result),
    };
  } catch {
    return null;
  }
}

/**
 * Lightweight client-side mirror of the Zod workload checks. The server still
 * re-validates with Zod (lib/validation.ts); keeping Zod out of this client
 * chunk removes ~30 kB of parse/hydration work from the landing page.
 */
function validateDraftLines(lines: DraftLine[]): string[] {
  const errors: string[] = [];
  if (lines.length === 0) {
    errors.push("Add at least one workload line.");
    return errors;
  }
  if (lines.length > MAX_LINES) {
    errors.push(`This free audit supports up to ${MAX_LINES} lines.`);
  }
  lines.forEach((line, index) => {
    const label = `Line ${index + 1}`;
    if (!line.name.trim()) errors.push(`${label}: give this line a name.`);
    if (!modelExists(line.modelId)) {
      errors.push(`${label}: choose a model from the catalog.`);
    }
    if (!Number.isInteger(line.requestsPerMonth) || line.requestsPerMonth < 1) {
      errors.push(`${label}: requests per month must be a whole number ≥ 1.`);
    } else if (line.requestsPerMonth > 500_000_000) {
      errors.push(`${label}: requests per month is outside the free tool's range.`);
    }
    if (!Number.isInteger(line.avgInputTokens) || line.avgInputTokens < 1) {
      errors.push(`${label}: average input tokens must be a whole number ≥ 1.`);
    } else if (line.avgInputTokens > 2_000_000) {
      errors.push(`${label}: input tokens are capped at 2,000,000 per request.`);
    }
    if (!Number.isInteger(line.avgOutputTokens) || line.avgOutputTokens < 1) {
      errors.push(`${label}: average output tokens must be a whole number ≥ 1.`);
    } else if (line.avgOutputTokens > 1_000_000) {
      errors.push(`${label}: output tokens are capped at 1,000,000 per request.`);
    }
    if (line.cacheableShare < 0 || line.cacheableShare > 1) {
      errors.push(`${label}: cacheable share must be between 0% and 100%.`);
    }
    if (line.batchableShare < 0 || line.batchableShare > 1) {
      errors.push(`${label}: batchable share must be between 0% and 100%.`);
    }
  });
  return errors;
}

function stripDraftLine(line: DraftLine): WorkloadLineInput {
  return {
    id: line.id,
    name: line.name.trim(),
    modelId: line.modelId,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    cacheableShare: line.cacheableShare,
    batchableShare: line.batchableShare,
  };
}

interface LineEditorProps {
  line: DraftLine;
  index: number;
  canRemove: boolean;
  onChange: (patch: Partial<DraftLine>, editedField?: string) => void;
  onRemove: () => void;
}

function LineEditor({
  line,
  index,
  canRemove,
  onChange,
  onRemove,
}: LineEditorProps) {
  const isInferred = (field: string) => line.inferredFields.includes(field);
  const controlClass = (field: string) =>
    `field-control${isInferred(field) ? " is-inferred" : ""}`;
  const flag = (field: string) =>
    isInferred(field) ? <span className="field-flag">Inferred</span> : null;

  const onNumber =
    (field: "requestsPerMonth" | "avgInputTokens" | "avgOutputTokens") =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const raw = Number(event.target.value);
      const value = Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
      onChange({ [field]: value }, field);
    };

  const onShare =
    (field: "cacheableShare" | "batchableShare") =>
    (event: ChangeEvent<HTMLInputElement>) => {
      const raw = Number(event.target.value);
      const percent = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 0;
      onChange({ [field]: percent / 100 }, field);
    };

  return (
    <div className="line-card">
      <div className="line-card-top">
        <div className="line-title-wrap">
          <span className="line-index">Line {index + 1}</span>
          {line.inferredFields.length > 0 ? (
            <span className="line-ai-chip">
              AI-filled · {line.inferredFields.length} inferred
            </span>
          ) : null}
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Remove ${line.name.trim() || `line ${index + 1}`}`}
          disabled={!canRemove}
          onClick={onRemove}
        >
          <TrashIcon />
        </button>
      </div>

      {line.note ? <p className="line-note">AI assumption: {line.note}</p> : null}

      <div className="field-grid">
        <label className="field span-4">
          <span className="field-label-row">
            <span className="field-label">Line name</span>
            {flag("name")}
          </span>
          <input
            className={controlClass("name")}
            type="text"
            maxLength={80}
            value={line.name}
            onChange={(event) => onChange({ name: event.target.value }, "name")}
          />
        </label>

        <label className="field span-4">
          <span className="field-label-row">
            <span className="field-label">Current model</span>
            {flag("modelId")}
          </span>
          <select
            className={controlClass("modelId")}
            value={line.modelId}
            onChange={(event) =>
              onChange({ modelId: event.target.value }, "modelId")
            }
          >
            {MODELS_BY_PROVIDER.map((group) => (
              <optgroup key={group.provider} label={group.label}>
                {group.models.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name} — {modelRoleLabel(model.role)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <label className="field span-4">
          <span className="field-label-row">
            <span className="field-label">Task type</span>
            {flag("taskType")}
          </span>
          <select
            className={controlClass("taskType")}
            value={line.taskType}
            onChange={(event) =>
              onChange({ taskType: event.target.value as TaskType }, "taskType")
            }
          >
            {TASK_TYPES.map((task) => (
              <option key={task} value={task}>
                {TASK_LABELS[task]}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field-label-row">
            <span className="field-label">Requests / month</span>
            {flag("requestsPerMonth")}
          </span>
          <input
            className={controlClass("requestsPerMonth")}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={line.requestsPerMonth}
            onFocus={(event) => event.currentTarget.select()}
            onChange={onNumber("requestsPerMonth")}
          />
        </label>

        <label className="field">
          <span className="field-label-row">
            <span className="field-label">Avg input tokens</span>
            {flag("avgInputTokens")}
          </span>
          <input
            className={controlClass("avgInputTokens")}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={line.avgInputTokens}
            onFocus={(event) => event.currentTarget.select()}
            onChange={onNumber("avgInputTokens")}
          />
        </label>

        <label className="field">
          <span className="field-label-row">
            <span className="field-label">Avg output tokens</span>
            {flag("avgOutputTokens")}
          </span>
          <input
            className={controlClass("avgOutputTokens")}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={line.avgOutputTokens}
            onFocus={(event) => event.currentTarget.select()}
            onChange={onNumber("avgOutputTokens")}
          />
        </label>

        <label className="field">
          <span className="field-label-row">
            <span className="field-label">Quality bar</span>
            {flag("qualityRequirement")}
          </span>
          <select
            className={controlClass("qualityRequirement")}
            value={line.qualityRequirement}
            title={QUALITY_HINTS[line.qualityRequirement]}
            onChange={(event) =>
              onChange(
                {
                  qualityRequirement: event.target.value as QualityRequirement,
                },
                "qualityRequirement",
              )
            }
          >
            {QUALITY_REQUIREMENTS.map((requirement) => (
              <option key={requirement} value={requirement}>
                {QUALITY_LABELS[requirement]}
              </option>
            ))}
          </select>
        </label>

        <label className="field span-6">
          <span className="field-label-row">
            <span className="field-label">Cacheable prefix share</span>
            {flag("cacheableShare")}
          </span>
          <span className="input-with-unit">
            <input
              className={controlClass("cacheableShare")}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={5}
              value={Math.round(line.cacheableShare * 100)}
              onFocus={(event) => event.currentTarget.select()}
              onChange={onShare("cacheableShare")}
            />
            <span className="input-unit">%</span>
          </span>
          <span className="field-sub">
            Repeated system prompt or shared context, as a share of input tokens
          </span>
        </label>

        <label className="field span-6">
          <span className="field-label-row">
            <span className="field-label">Batchable share</span>
            {flag("batchableShare")}
          </span>
          <span className="input-with-unit">
            <input
              className={controlClass("batchableShare")}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={5}
              value={Math.round(line.batchableShare * 100)}
              onFocus={(event) => event.currentTarget.select()}
              onChange={onShare("batchableShare")}
            />
            <span className="input-unit">%</span>
          </span>
          <span className="field-sub">
            Requests that can wait up to 24 hours for a cheaper batch price
          </span>
        </label>
      </div>
    </div>
  );
}

export function AuditBuilder() {
  const [state, setState] = useState<PersistedState>(createInitialState);
  const [hydrated, setHydrated] = useState(false);
  const [status, setStatus] = useState<"idle" | "extracting" | "calculating">(
    "idle",
  );
  const [intakeMessage, setIntakeMessage] = useState("");
  const [formErrors, setFormErrors] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const loaded = parsePersisted(raw);
        if (loaded) {
          // localStorage only exists after hydration; restoring it here avoids
          // a server/client markup mismatch while keeping drafts across reloads.
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setState(loaded);
        }
      }
    } catch {
      // Private mode or unavailable storage: the audit still works in memory.
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota / privacy-mode write failures.
    }
  }, [state, hydrated]);

  function clearErrors() {
    if (formErrors.length) setFormErrors([]);
  }

  function scrollToEditor() {
    window.setTimeout(() => {
      document
        .getElementById("workload-editor")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  }

  function switchMode(mode: "describe" | "manual") {
    clearErrors();
    setState((prev) => ({
      ...prev,
      mode,
      lines:
        mode === "manual" && prev.lines.length === 0
          ? [createDefaultLine()]
          : prev.lines,
      result: mode === "manual" ? null : prev.result,
    }));
  }

  function fallbackToManual(message: string) {
    setIntakeMessage("");
    setFormErrors([]);
    setState((prev) => ({
      ...prev,
      mode: "manual",
      summary: "",
      fallbackMessage: message,
      result: null,
      lines:
        prev.lines.length > 0 ? prev.lines : [createDefaultLine()],
    }));
    scrollToEditor();
  }

  async function handleExtract() {
    if (status === "extracting") return;
    const text = state.text.trim();
    if (text.length < MIN_INTAKE_CHARS) {
      setIntakeMessage(
        `Add a little more detail first — at least ${MIN_INTAKE_CHARS} characters.`,
      );
      return;
    }
    if (text.length > MAX_INTAKE_CHARS) {
      setIntakeMessage(`Keep the description under ${MAX_INTAKE_CHARS} characters.`);
      return;
    }
    clearErrors();
    setStatus("extracting");
    setIntakeMessage("Reading your description and extracting workload lines…");
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: IntakeResponse;
        message?: string;
      };
      if (
        !response.ok ||
        !data.ok ||
        !data.data ||
        !Array.isArray(data.data.lines) ||
        data.data.lines.length === 0
      ) {
        fallbackToManual(
          data.message ??
            "The AI intake couldn't parse that description, so we didn't guess. Your words are still above; use the manual form below to continue.",
        );
        return;
      }
      const lines: DraftLine[] = data.data.lines.map((line) => ({
        id: newLineId(),
        name: line.name,
        modelId: line.modelId,
        requestsPerMonth: line.requestsPerMonth,
        avgInputTokens: line.avgInputTokens,
        avgOutputTokens: line.avgOutputTokens,
        taskType: line.taskType,
        qualityRequirement: line.qualityRequirement,
        cacheableShare: line.cacheableShare,
        batchableShare: line.batchableShare,
        inferredFields: line.inferredFields,
        note: line.note,
      }));
      setState((prev) => ({
        ...prev,
        mode: "describe",
        lines,
        summary: data.data?.summary ?? "",
        fallbackMessage: "",
        result: null,
      }));
      setIntakeMessage(
        `Extracted ${lines.length} ${lines.length === 1 ? "line" : "lines"}. Review the inferred fields below — no cost has been calculated yet.`,
      );
      scrollToEditor();
    } catch {
      fallbackToManual(
        "Couldn't reach the intake service. Nothing was extracted or charged — use the manual form below, or try again.",
      );
    } finally {
      setStatus("idle");
    }
  }

  function handleLoadDemo() {
    clearErrors();
    setIntakeMessage("");
    const lines = DEMO_LINES.map((line, index) =>
      createDefaultLine({
        ...line,
        id: `demo-${index + 1}`,
        inferredFields: [],
        note: "Example workload line — edit freely.",
      }),
    );
    setState((prev) => ({
      ...prev,
      mode: "manual",
      lines,
      summary: "",
      fallbackMessage: "",
      result: null,
    }));
  }

  function patchLine(id: string, patch: Partial<DraftLine>, editedField?: string) {
    clearErrors();
    setState((prev) => ({
      ...prev,
      result: null,
      lines: prev.lines.map((line) =>
        line.id === id
          ? {
              ...line,
              ...patch,
              inferredFields: editedField
                ? line.inferredFields.filter((field) => field !== editedField)
                : line.inferredFields,
            }
          : line,
      ),
    }));
  }

  function addLine() {
    clearErrors();
    setState((prev) => {
      if (prev.lines.length >= MAX_LINES) return prev;
      return {
        ...prev,
        result: null,
        lines: [
          ...prev.lines,
          createDefaultLine({
            name: `Workload line ${prev.lines.length + 1}`,
          }),
        ],
      };
    });
  }

  function removeLine(id: string) {
    clearErrors();
    setState((prev) => {
      if (prev.lines.length <= 1) return prev;
      return {
        ...prev,
        result: null,
        lines: prev.lines.filter((line) => line.id !== id),
      };
    });
  }

  function resetAll() {
    clearErrors();
    setIntakeMessage("");
    setState(createInitialState());
  }

  async function handleCalculate() {
    if (status === "calculating") return;
    const payload = state.lines.map(stripDraftLine);
    const errors = validateDraftLines(state.lines);
    if (errors.length > 0) {
      setFormErrors(errors.slice(0, 6));
      window.setTimeout(() => {
        document
          .getElementById("builder-error")
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 30);
      return;
    }
    clearErrors();
    setStatus("calculating");
    try {
      const response = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: payload }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        slug?: string;
        report?: AuditReport;
        error?: string;
        errors?: string[];
      };
      if (!response.ok || !data.ok || !data.slug || !data.report) {
        setFormErrors(
          [
            data.error ?? "Could not run the audit.",
            ...(data.errors ?? []),
          ].slice(0, 6),
        );
        return;
      }
      setState((prev) => ({
        ...prev,
        fallbackMessage: "",
        result: { slug: data.slug as string, report: data.report as AuditReport },
      }));
      window.setTimeout(() => {
        document
          .getElementById("audit-builder")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
    } catch {
      setFormErrors([
        "Couldn't reach the audit service. Check your connection and try again.",
      ]);
    } finally {
      setStatus("idle");
    }
  }

  if (state.result) {
    return (
      <div
        className="builder-shell"
        id="audit-builder"
        aria-live="polite"
      >
        <ResultsView
          report={state.result.report}
          slug={state.result.slug}
          variant="private"
          onEdit={() => {
            clearErrors();
            setState((prev) => ({ ...prev, result: null }));
            window.setTimeout(() => {
              document
                .getElementById("audit")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 40);
          }}
        />
      </div>
    );
  }

  const charCount = state.text.length;
  const overLimit = charCount > MAX_INTAKE_CHARS;
  const canExtract =
    state.text.trim().length >= MIN_INTAKE_CHARS &&
    !overLimit &&
    status !== "extracting";

  return (
    <div className="builder-shell" id="audit-builder">
      <div className="builder-tabs" role="tablist" aria-label="Workload input method">
        <button
          type="button"
          role="tab"
          id="tab-describe"
          aria-selected={state.mode === "describe"}
          aria-controls="panel-describe"
          className="builder-tab"
          onClick={() => switchMode("describe")}
        >
          Describe it <span className="tab-kicker">plain English + AI</span>
        </button>
        <button
          type="button"
          role="tab"
          id="tab-manual"
          aria-selected={state.mode === "manual"}
          aria-controls="panel-manual"
          className="builder-tab"
          onClick={() => switchMode("manual")}
        >
          Fill it in <span className="tab-kicker">manual, no AI</span>
        </button>
      </div>

      <div className="builder-body">
        <div
          id="panel-describe"
          role="tabpanel"
          aria-labelledby="tab-describe"
          hidden={state.mode !== "describe"}
          className="intake-panel"
        >
          <div className="intake-label-row">
            <label htmlFor="intake-text">Describe your LLM workload</label>
            <span className={`char-count ${overLimit ? "over" : ""}`}>
              {charCount} / {MAX_INTAKE_CHARS}
            </span>
          </div>
          <textarea
            id="intake-text"
            className="intake-textarea"
            maxLength={MAX_INTAKE_CHARS}
            rows={4}
            placeholder={SAMPLE_DESCRIPTION}
            value={state.text}
            onChange={(event) => {
              setState((prev) => ({ ...prev, text: event.target.value }));
              if (intakeMessage) setIntakeMessage("");
            }}
          />
          <p className="intake-helper">
            Include models, volume, rough prompt and response sizes, and whether
            work can wait overnight. We&apos;ll parse it, then show every field
            for you to review before any cost is calculated.
          </p>
          <div className="intake-actions">
            <button
              type="button"
              className="btn btn-accent"
              onClick={handleExtract}
              disabled={!canExtract}
            >
              {status === "extracting" ? (
                <>
                  <SpinnerIcon /> Extracting…
                </>
              ) : (
                <>
                  <CheckIcon /> Extract workload lines
                </>
              )}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => {
                setState((prev) => ({ ...prev, text: SAMPLE_DESCRIPTION }));
                setIntakeMessage("");
              }}
            >
              Use sample description
            </button>
            <button
              type="button"
              className="btn-text"
              onClick={() => switchMode("manual")}
            >
              Skip AI — fill it in manually
            </button>
            <span className="intake-status" role="status" aria-live="polite">
              {intakeMessage}
            </span>
          </div>
        </div>

        <div
          id="panel-manual"
          role="tabpanel"
          aria-labelledby="tab-manual"
          hidden={state.mode !== "manual"}
          className="intake-panel"
        >
          <p className="manual-hint">
            Fill in a line for each model workload. Nothing is calculated until
            you press Calculate my audit; the same deterministic engine runs with
            AI turned off.
          </p>
          <div className="intake-actions" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={handleLoadDemo}
            >
              Load the demo workload
            </button>
            <span className="builder-note">
              Two lines: a support bot plus a nightly tagging job.
            </span>
          </div>
        </div>

        <div id="workload-editor" aria-labelledby="editor-heading">
          {state.mode === "manual" && state.fallbackMessage ? (
            <div className="fallback-alert" role="alert">
              <AlertIcon />
              <span>
                <strong>AI intake is off for this run.</strong>{" "}
                {state.fallbackMessage}
              </span>
            </div>
          ) : null}

          {state.mode === "describe" && state.summary && state.lines.length > 0 ? (
            <div className="review-banner" role="status">
              <strong>Review before pricing.</strong>
              <span>
                We read your description as: “{state.summary}” Fields marked{" "}
                <span className="field-flag">Inferred</span> were filled or
                defaulted by the AI parser — edit anything that is wrong. No
                cost has been calculated yet.
              </span>
            </div>
          ) : null}

          {formErrors.length > 0 ? (
            <div
              className="form-error"
              id="builder-error"
              role="alert"
              tabIndex={-1}
            >
              <strong>Check these before running the audit:</strong>
              <ul>
                {formErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {state.lines.length === 0 ? (
            <div className="manual-hint" style={{ marginTop: 18 }}>
              No workload lines yet. Describe your stack above and press{" "}
              <strong>Extract workload lines</strong>, or switch to{" "}
              <strong>Fill it in</strong> to enter numbers yourself. Nothing is
              priced until you review the lines and press Calculate.
            </div>
          ) : (
            <>
              <div className="editor-head">
                <h3 id="editor-heading">
                  {state.mode === "describe" ? "Review the lines" : "Workload lines"}
                </h3>
                <span className="line-count">
                  {state.lines.length} of {MAX_LINES} lines
                </span>
              </div>
              <p className="manual-hint">
                Cacheable share is the repeated prefix (system prompt or shared
                context) as a share of input tokens. Batchable share is the
                portion of requests that can wait up to 24 hours.
              </p>
              {state.lines.map((line, index) => (
                <LineEditor
                  key={line.id}
                  line={line}
                  index={index}
                  canRemove={state.lines.length > 1}
                  onChange={(patch, editedField) =>
                    patchLine(line.id, patch, editedField)
                  }
                  onRemove={() => removeLine(line.id)}
                />
              ))}
            </>
          )}

          {state.lines.length > 0 ? (
            <div className="builder-actions">
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={addLine}
                disabled={state.lines.length >= MAX_LINES}
              >
                <PlusIcon /> Add line
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={resetAll}
              >
                <ResetIcon /> Start over
              </button>
              <span className="spacer" />
              <span className="builder-note">
                Deterministic math. No AI in the cost engine.
              </span>
              <button
                type="button"
                className="btn btn-accent"
                onClick={handleCalculate}
                disabled={status === "calculating"}
              >
                {status === "calculating" ? (
                  <>
                    <SpinnerIcon /> Running the numbers…
                  </>
                ) : (
                  <>
                    <CheckIcon /> Calculate my audit
                  </>
                )}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
