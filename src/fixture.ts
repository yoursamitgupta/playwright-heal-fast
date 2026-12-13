import fs from 'node:fs';
import path from 'node:path';
import { test as base, errors, type Locator, type Page } from '@playwright/test';
import { captureInteractiveDom } from './snapshot/domCapturer.js';
import { rankSelectorCandidates } from './matcher/deterministicHealer.js';
import { escalateToLlm } from './matcher/llmEscalator.js';
import type { HealCandidate, HealLockEntry, HealOptions, InteractiveElement } from './types.js';

const HEALABLE_METHODS = new Set([
  'click',
  'dblclick',
  'fill',
  'type',
  'press',
  'check',
  'uncheck',
  'selectOption',
  'hover',
  'innerText',
  'textContent',
]);

export function resolveCandidateLocator(page: Page, candidate: HealCandidate): Locator {
  const el = candidate.element;
  if (!el)
    return page.locator(candidate.selector);
  if (candidate.playwrightMethod === 'getByTestId' && el.testId)
    return page.getByTestId(el.testId);
  const accessibleName = el.ariaLabel || el.text;
  if (candidate.playwrightMethod === 'getByRole' && el.role && accessibleName)
    return page.getByRole(el.role as Parameters<Page['getByRole']>[0], { name: accessibleName });
  if (candidate.playwrightMethod === 'getByText' && el.text)
    return page.getByText(el.text);
  return page.locator(el.cssPath);
}

export async function healFailedSelector(
  page: Page,
  failedSelector: string,
  options: HealOptions = {},
): Promise<HealCandidate | null> {
  const threshold = options.threshold ?? 0.78;
  const escalationFloor = options.escalationFloor ?? 0.50;
  const elements: InteractiveElement[] = await captureInteractiveDom(page, options.redactPII ?? true);
  const sys1 = rankSelectorCandidates(failedSelector, elements);
  if (sys1 && sys1.confidence >= threshold)
    return sys1;

  if (options.llm && sys1 && sys1.confidence >= escalationFloor)
    return await escalateToLlm(failedSelector, elements, options.llm);

  return null;
}

export function writeHealLockfile(lockfilePath: string, entries: HealLockEntry[]): void {
  if (entries.length === 0)
    return;
  const resolved = path.resolve(lockfilePath);
  let existing: HealLockEntry[] = [];
  if (fs.existsSync(resolved)) {
    try {
      existing = JSON.parse(fs.readFileSync(resolved, 'utf8')) as HealLockEntry[];
    } catch {
      existing = [];
    }
  }
  const merged = [...existing, ...entries];
  fs.writeFileSync(resolved, JSON.stringify(merged, null, 2) + '\n', 'utf8');
}

export function formatHealDiffSummary(entries: HealLockEntry[]): string {
  if (entries.length === 0)
    return '';
  const lines = ['', '=== playwright-heal-fast: Selector Healing Diff Summary ==='];
  for (const entry of entries) {
    lines.push(`- ${entry.originalSelector}`);
    lines.push(`+ ${entry.healedSelector}  (confidence=${entry.confidence.toFixed(2)}, ${entry.source}, ${entry.latencyMs.toFixed(2)}ms)`);
  }
  return lines.join('\n');
}

function wrapLocator(
  page: Page,
  locator: Locator,
  rawSelector: string,
  options: HealOptions,
  recorded: HealLockEntry[],
): Locator {
  const actionTimeout = options.actionTimeoutMs ?? 3000;
  return new Proxy(locator, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof prop !== 'string' || !HEALABLE_METHODS.has(prop) || typeof value !== 'function')
        return typeof value === 'function' ? value.bind(target) : value;

      return async (...args: unknown[]) => {
        const lastArg = args.at(-1);
        const hasTimeout = typeof lastArg === 'object' && lastArg !== null && 'timeout' in lastArg;
        const callArgs = hasTimeout ? args : [...args, { timeout: actionTimeout }];
        try {
          return await (value as (...a: unknown[]) => Promise<unknown>).apply(target, callArgs);
        } catch (err) {
          if (!(err instanceof errors.TimeoutError) && !(err instanceof Error && err.name === 'TimeoutError'))
            throw err;
          const healed = await healFailedSelector(page, rawSelector, options);
          if (!healed)
            throw err;
          recorded.push({
            originalSelector: rawSelector,
            healedSelector: healed.selector,
            confidence: healed.confidence,
            source: healed.source,
            latencyMs: healed.latencyMs,
            url: page.url(),
            timestamp: new Date().toISOString(),
          });
          const healedLocator = resolveCandidateLocator(page, healed);
          const healedFn = Reflect.get(healedLocator, prop) as (...a: unknown[]) => Promise<unknown>;
          return await healedFn.apply(healedLocator, callArgs);
        }
      };
    },
  });
}

export function wrapPageWithHealing(page: Page, options: HealOptions = {}, recorded: HealLockEntry[] = []): Page {
  return new Proxy(page, {
    get(target, prop, receiver) {
      if (prop === 'locator') {
        return (selector: string, locatorOptions?: Parameters<Page['locator']>[1]) =>
          wrapLocator(target, target.locator(selector, locatorOptions), selector, options, recorded);
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

export function createHealingTest(options: HealOptions = {}) {
  const lockfilePath = options.lockfilePath ?? '.playwright-heal-lock.json';
  return base.extend<{ page: Page }>({
    page: async ({ page }, use) => {
      const recorded: HealLockEntry[] = [];
      const wrapped = wrapPageWithHealing(page, options, recorded);
      await use(wrapped);
      if (recorded.length > 0) {
        writeHealLockfile(lockfilePath, recorded);
        // eslint-disable-next-line no-console
        console.log(formatHealDiffSummary(recorded));
      }
    },
  });
}

export const test = createHealingTest();
export { expect } from '@playwright/test';
