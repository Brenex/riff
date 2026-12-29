const DEFAULT_THRESHOLD = 2;
const DEFAULT_BASE_MS = 30_000;
const DEFAULT_MAX_MS = 15 * 60_000;

export function cleanText(value: string, max = 200): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function errorPart(value: unknown): { text: string; next?: unknown } {
  if (!(value instanceof Error)) {
    if (value && typeof value === "object") {
      const record = value as { code?: unknown; message?: unknown; cause?: unknown };
      const code = typeof record.code === "string" ? record.code : "";
      const message = typeof record.message === "string" ? cleanText(record.message) : "";
      const text = [code, message].filter(Boolean).join(": ");
      return { text: text || "error", next: record.cause };
    }
    return { text: typeof value === "string" ? cleanText(value) || "error" : "error" };
  }

  const withMeta = value as Error & {
    code?: unknown;
    cause?: unknown;
    errors?: unknown[];
  };
  const code = typeof withMeta.code === "string" ? withMeta.code : "";
  const message = cleanText(value.message);
  let next = withMeta.cause;
  if (next === undefined && Array.isArray(withMeta.errors) && withMeta.errors.length > 0) {
    next = withMeta.errors[0];
  }
  if (!message && !code && value.name === "AggregateError" && next !== undefined) {
    return { text: "", next };
  }
  const label = code || value.name || "Error";
  const text = message && message !== label ? `${label}: ${message}` : label;
  return { text, next };
}

export function formatError(error: unknown): string {
  const parts: string[] = [];
  const seen = new Set<unknown>();
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current !== undefined && !seen.has(current); depth += 1) {
    seen.add(current);
    const { text, next } = errorPart(current);
    if (text && parts[parts.length - 1] !== text) parts.push(text);
    current = next;
  }
  return parts.join(" <- ") || "error";
}

export function parseRetryAfter(header: string | null, now = Date.now()): number | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1_000;
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isNaN(dateMs)) return null;
  return Math.max(0, dateMs - now);
}

export async function readErrorDetail(response: Response): Promise<string> {
  try {
    const raw = (await response.text()).trim();
    if (!raw) return cleanText(response.statusText, 160);
    try {
      const parsed = JSON.parse(raw) as { error?: unknown; message?: unknown };
      if (typeof parsed.error === "string" && parsed.error.trim()) {
        return cleanText(parsed.error, 160);
      }
      if (typeof parsed.message === "string" && parsed.message.trim()) {
        return cleanText(parsed.message, 160);
      }
    } catch {
      // Not JSON; fall back to HTML title or plain text
    }
    if (/^<!doctype|^<html/i.test(raw)) {
      const title = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
      return cleanText(title ?? response.statusText, 160);
    }
    return cleanText(raw, 160);
  } catch {
    return cleanText(response.statusText, 160);
  }
}

export type AcquireResult =
  | { allowed: true; probe: boolean }
  | { allowed: false; retryAfterMs: number };

export interface CircuitBreakerOptions {
  threshold?: number;
  baseMs?: number;
  maxMs?: number;
  now?: () => number;
}

export interface CircuitBreaker {
  acquire(): AcquireResult;
  recordSuccess(): { recovered: boolean; previousFailures: number };
  recordFailure(options?: {
    immediate?: boolean;
    retryAfterMs?: number | null;
  }): { failures: number; backoffMs: number };
  releaseProbe(): void;
  needsProbe(): boolean;
}

export function createCircuitBreaker(options: CircuitBreakerOptions = {}): CircuitBreaker {
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  const baseMs = options.baseMs ?? DEFAULT_BASE_MS;
  const maxMs = options.maxMs ?? DEFAULT_MAX_MS;
  const now = options.now ?? Date.now;

  let consecutiveFailures = 0;
  let openUntil = 0;
  let probing = false;

  return {
    acquire(): AcquireResult {
      if (openUntil === 0) {
        return { allowed: true, probe: false };
      }
      const remaining = openUntil - now();
      if (remaining > 0) {
        return { allowed: false, retryAfterMs: remaining };
      }
      if (probing) {
        return { allowed: false, retryAfterMs: Math.max(1_000, baseMs) };
      }
      probing = true;
      return { allowed: true, probe: true };
    },

    recordSuccess() {
      const previousFailures = consecutiveFailures;
      const recovered = openUntil > 0;
      consecutiveFailures = 0;
      openUntil = 0;
      probing = false;
      return { recovered, previousFailures };
    },

    recordFailure(failureOptions = {}) {
      consecutiveFailures += 1;
      probing = false;
      const retryAfter = Math.min(maxMs, Math.max(0, failureOptions.retryAfterMs ?? 0));
      const shouldOpen =
        consecutiveFailures >= threshold || failureOptions.immediate === true || retryAfter > 0;
      if (!shouldOpen) {
        return { failures: consecutiveFailures, backoffMs: 0 };
      }
      const step = Math.max(0, consecutiveFailures - threshold);
      const exponential = Math.min(maxMs, baseMs * 2 ** step);
      const backoffMs = Math.max(exponential, retryAfter);
      openUntil = now() + backoffMs;
      return { failures: consecutiveFailures, backoffMs };
    },

    releaseProbe() {
      probing = false;
    },

    needsProbe() {
      return openUntil > 0;
    },
  };
}
