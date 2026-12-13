# Architecture

`playwright-heal-fast` uses a two-tier **System-1 / System-2** healing pipeline to repair broken Playwright locators without cloud latency or token bloat on every failure.

```mermaid
flowchart TD
    A["Playwright Action (click / fill / ...)"] --> B{"Succeeds within actionTimeoutMs?"}
    B -- Yes --> C["Normal Test Execution (0ms overhead)"]
    B -- TimeoutError --> D["domCapturer: Capture PII-Redacted Interactive DOM"]
    D --> E["System-1: deterministicHealer (<15ms, 0 network)"]
    E --> F{"Confidence >= threshold (0.78)?"}
    F -- Yes --> G["Execute Healed Locator & Record to .playwright-heal-lock.json"]
    F -- "Borderline (0.50 - 0.77) & llm configured" --> H["System-2: llmEscalator (Ollama / OpenAI-compatible)"]
    F -- "< 0.50 or no llm" --> I["Re-throw Original TimeoutError"]
    H --> J{"Valid Candidate Returned?"}
    J -- Yes --> G
    J -- No --> I
```

## Module Responsibilities

- `src/snapshot/domCapturer.ts`: Evaluates in-page to collect interactive elements (`button`, `a`, `input`, `select`, `textarea`, `[role]`, `[data-testid]`), redacts PII, and computes a compact CSS fallback path.
- `src/matcher/deterministicHealer.ts`: Tokenizes the failed selector (IDs, classes, `data-testid`, `name`, `placeholder`, `aria-label`, text) and scores candidates using weighted token Jaccard + attribute bonuses + Levenshtein similarity.
- `src/matcher/llmEscalator.ts`: Sends only the top-ranked interactive candidates (already PII-redacted) to a local Ollama or OpenAI-compatible chat completions endpoint when System-1 is borderline.
- `src/fixture.ts`: Wraps Playwright's `page` via `test.extend`, intercepts `TimeoutError` on `page.locator(...)` actions, updates `.playwright-heal-lock.json`, and prints a ready-to-apply diff summary.
