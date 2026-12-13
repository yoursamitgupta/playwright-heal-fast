import type { HealCandidate, InteractiveElement, LlmConfig } from '../types.js';
import { buildPlaywrightSelector } from './deterministicHealer.js';

/**
 * Optional System-2 fallback using a local Ollama or OpenAI-compatible chat completions endpoint.
 * Triggered only when System-1 confidence falls in the borderline range (0.50-0.77).
 */
export async function escalateToLlm(
  failedSelector: string,
  elements: InteractiveElement[],
  config: LlmConfig,
): Promise<HealCandidate | null> {
  const start = performance.now();
  const candidates = elements.slice(0, 25).map((el, index) => ({
    index,
    tag: el.tag,
    role: el.role,
    ariaLabel: el.ariaLabel,
    testId: el.testId,
    name: el.name,
    placeholder: el.placeholder,
    text: el.text,
  }));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs ?? 8000);

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.apiKey)
      headers['Authorization'] = `Bearer ${config.apiKey}`;

    const response = await fetch(config.endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        temperature: 0,
        messages: [
          {
            role: 'system',
            content: 'Pick the best matching element index for a broken Playwright selector. Reply with JSON: {"index": <number>, "confidence": <0-1>}.',
          },
          {
            role: 'user',
            content: JSON.stringify({ failedSelector, candidates }),
          },
        ],
      }),
    });

    if (!response.ok)
      return null;

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content)
      return null;

    const jsonMatch = /\{[\s\S]*\}/.exec(content);
    if (!jsonMatch)
      return null;
    const parsed = JSON.parse(jsonMatch[0]) as { index?: number; confidence?: number };
    if (typeof parsed.index !== 'number' || parsed.index < 0 || parsed.index >= candidates.length)
      return null;

    const matched = elements[parsed.index];
    const { selector, method } = buildPlaywrightSelector(matched);
    return {
      selector,
      playwrightMethod: method,
      confidence: typeof parsed.confidence === 'number' ? Math.min(1, Math.max(0, parsed.confidence)) : 0.75,
      source: 'system2',
      latencyMs: Number((performance.now() - start).toFixed(3)),
      element: matched,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
