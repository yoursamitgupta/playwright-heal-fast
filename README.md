# playwright-heal-fast

**Deterministic `< 15ms` Self-Healing Playwright Fixture with Optional Local LLM Fallback** · **Apache-2.0** · **Zero-Egress Default**

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)
[![Node >=20](https://img.shields.io/badge/node-%3E%3D20-green.svg)](./package.json)

A frontend refactor renames `#submit-order-btn` to `[data-testid="complete-order-btn"]`. Your app works fine; your Playwright CI suite is suddenly red on `TimeoutError`.

## The Problem

Flaky CSS/ID selectors are the #1 reason teams stop trusting end-to-end tests. Commercial "AI self-healing" tools try to fix this by shipping your entire DOM to a cloud LLM on every failure—adding 2–5 seconds per broken step, burning tokens, and quietly leaking customer PII from the page into third-party logs.

You don't need a 70B-parameter model to figure out that `#submit-order-btn` became `[data-testid="complete-order-btn"]`.

`playwright-heal-fast` is a drop-in Playwright test fixture that:
- Adds **0ms overhead** on passing locators.
- Catches `TimeoutError` and repairs broken locators in-process in **`< 15ms`** (actually ~1ms on 250 elements) with **zero network calls** (System-1).
- Redacts emails, credit cards, SSNs, JWTs, and password inputs **before** matching or optional local Ollama / OpenAI-compatible escalation (System-2).
- Writes `.playwright-heal-lock.json` and prints a ready-to-apply selector diff at the end of the run so you can fix the test permanently instead of hiding rot forever.

## Benchmarks (`npm run bench`)

Measured locally with `npm run bench` (100 iterations per DOM size, deterministic System-1 healer):

| Interactive DOM Elements | Iterations | p50 Latency | p95 Latency | Network Calls |
| ---: | ---: | ---: | ---: | ---: |
| 25 | 100 | 0.105 ms | 0.212 ms | 0 |
| 100 | 100 | 0.416 ms | 0.455 ms | 0 |
| 250 | 100 | 1.046 ms | 1.094 ms | 0 |

## 60-Second Quickstart

### 1. Install

```bash
npm i -D playwright-heal-fast
```

### 2. Swap One Import Line

```ts
import { test, expect } from 'playwright-heal-fast';

test('checkout flow', async ({ page }) => {
  await page.goto('https://example.com/checkout');
  await page.locator('#customer_email_field').fill('alex@example.com');
  await page.locator('button#complete-order-submit').click();
});
```

### 3. Optional: Custom Threshold & Local Ollama System-2 Fallback

Only borderline System-1 matches (`0.50–0.77` by default) ever touch System-2—and only with the top-ranked, PII-redacted candidates:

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

### Run Demo, Benchmarks & Tests Locally

```bash
npm run demo
npm run bench
npm test
```

## How It Works

1. **Zero-Overhead Happy Path:** Wraps Playwright's `page` via `test.extend`. If `page.locator(...)` succeeds within `actionTimeoutMs`, nothing runs.
2. **PII-Redacted Interactive DOM Capture (`domCapturer.ts`):** On `TimeoutError`, snapshots only interactive elements (`button`, `a`, `input`, `select`, `textarea`, `[role]`, `[data-testid]`) and scrubs sensitive values.
3. **System-1 Deterministic Healer (`deterministicHealer.ts`):** Scores candidates via weighted token Jaccard overlap, role/tag/attribute bonuses, and Levenshtein similarity.
4. **System-2 Optional Escalation (`llmEscalator.ts`):** For borderline scores, queries your configured local Ollama or OpenAI-compatible endpoint with only the redacted shortlist.
5. **Lockfile & Diff Summary:** Persists healed mappings to `.playwright-heal-lock.json` and outputs a clean selector diff after the run.

## Governance & Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System-1 / System-2 Mermaid pipeline & module breakdown
- [SECURITY.md](./SECURITY.md) — Zero-Egress guarantee & PII redaction policy
- [CONTRIBUTING.md](./CONTRIBUTING.md) — How to contribute
- [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) — Community standards
- [docs/LAUNCH_BLOG_DRAFT.md](./docs/LAUNCH_BLOG_DRAFT.md) — Background & launch notes
- [LICENSE](./LICENSE) — Apache License 2.0
