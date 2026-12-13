# playwright-heal-fast

Drop-in Playwright test fixture (`npm i -D playwright-heal-fast`) that catches `TimeoutError` on broken locators and repairs them deterministically in **<15ms** (zero network calls), with optional local Ollama / OpenAI-compatible System-2 fallback.

## Why `playwright-heal-fast`?

- **Zero-egress by default:** System-1 deterministic matching runs in-process using weighted token overlap, attribute similarity, role/tag matching, and Levenshtein distance.
- **PII-safe DOM capture:** Emails, cards, SSNs, JWTs, and password inputs are redacted before matching or optional LLM escalation.
- **Actionable lockfile & diff:** Records healed selectors to `.playwright-heal-lock.json` and prints a ready-to-apply diff at the end of the test run.

## Quickstart

```bash
npm i -D playwright-heal-fast
```

Swap your Playwright test import:

```ts
import { test, expect } from 'playwright-heal-fast';

test('checkout flow', async ({ page }) => {
  await page.goto('https://example.com/checkout');
  await page.locator('#customer_email_field').fill('alex@example.com');
  await page.locator('button#complete-order-submit').click();
});
```

### Custom Threshold & Optional Local Ollama Fallback

```ts
import { createHealingTest, expect } from 'playwright-heal-fast';

export const test = createHealingTest({
  threshold: 0.78,
  escalationFloor: 0.50,
  llm: {
    endpoint: 'http://localhost:11434/v1/chat/completions',
    model: 'qwen2.5-coder:3b',
  },
});
export { expect };
```

## 60-Second Demo & Benchmarks

```bash
npm run demo
npm run bench
npm test
```
