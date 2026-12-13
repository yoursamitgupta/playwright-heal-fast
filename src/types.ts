export interface LlmConfig {
  /** OpenAI-compatible or Ollama chat completions URL, e.g. http://localhost:11434/v1/chat/completions */
  endpoint: string;
  /** Model identifier, e.g. qwen2.5-coder:3b */
  model: string;
  /** Optional bearer token (omit for local Ollama). */
  apiKey?: string;
  /** Request timeout in ms (default: 8000). */
  timeoutMs?: number;
}

export interface HealOptions {
  /** Minimum System-1 confidence (0-1) to auto-heal (default: 0.78). */
  threshold?: number;
  /** Borderline lower bound for System-2 LLM escalation (default: 0.50). */
  escalationFloor?: number;
  /** Path to lockfile recording healed selectors (default: '.playwright-heal-lock.json'). */
  lockfilePath?: string;
  /** Action timeout in ms before catching TimeoutError and healing (default: 3000). */
  actionTimeoutMs?: number;
  /** Redact PII from captured DOM text/attributes (default: true). */
  redactPII?: boolean;
  /** Optional System-2 fallback config (disabled by default for zero-egress). */
  llm?: LlmConfig;
}

export interface InteractiveElement {
  tag: string;
  role?: string;
  ariaLabel?: string;
  testId?: string;
  id?: string;
  name?: string;
  placeholder?: string;
  type?: string;
  text?: string;
  hierarchy: string[];
  cssPath: string;
}

export type PlaywrightLocatorMethod = 'getByRole' | 'getByTestId' | 'getByText' | 'locator';

export interface HealCandidate {
  selector: string;
  playwrightMethod: PlaywrightLocatorMethod;
  confidence: number;
  source: 'system1' | 'system2';
  latencyMs: number;
  element?: InteractiveElement;
}

export interface HealLockEntry {
  originalSelector: string;
  healedSelector: string;
  confidence: number;
  source: 'system1' | 'system2';
  latencyMs: number;
  url: string;
  timestamp: string;
}
