# Healing Flaky Playwright Selectors in <15ms Without Cloud Token Bloat

Every SDET team hits the same wall: a frontend refactor renames `#submit-order-btn` to `[data-testid="complete-order-btn"]`, and CI fails on `TimeoutError`.

Cloud "AI self-healing" tools solve this by shipping your entire DOM to an LLM on every failure—adding 2–5 seconds per step, burning tokens, and leaking PII.

## Enter `playwright-heal-fast` (System-1 + System-2)

`playwright-heal-fast` is an Apache-2.0 drop-in Playwright fixture (`npm i -D playwright-heal-fast`) built around a two-tier architecture:

1. **System-1 (`<15ms`, 0 network calls):** Captures a PII-redacted interactive DOM map and scores candidates using weighted token overlap, role/tag matching, and Levenshtein similarity.
2. **System-2 (Optional, local-first):** Only when System-1 confidence is borderline (`0.50–0.77`), escalate to a local Ollama (`http://localhost:11434`) or OpenAI-compatible endpoint.
3. **Lockfile + Diff Summary:** Writes `.playwright-heal-lock.json` and prints a ready-to-apply selector diff at the end of the run so you fix the test permanently.

Try it locally in 5 seconds:

```bash
npm i -D playwright-heal-fast
npm run demo
```
