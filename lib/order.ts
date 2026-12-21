import { MODELS } from "./models";

/**
 * Catalog order is the deterministic tie-breaker for equal-cost models.
 * Kept separate so engine.ts and tests can import it without cycles.
 */
export const MODEL_LIST = [...MODELS];
