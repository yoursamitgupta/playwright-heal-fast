# Security Policy

## Zero-Egress Local-First Posture

`playwright-heal-fast` is designed for **zero-egress** execution by default:

1. **System-1 Deterministic Engine (Default):** All DOM capture, PII redaction, token/attribute scoring, and Levenshtein matching run 100% locally in-process with zero network calls.
2. **PII Redaction Before Capture:** `captureInteractiveDom` redacts email addresses, credit card numbers, SSNs, JWTs/bearer tokens, and `<input type="password">` values before building the interactive DOM map.
3. **Opt-In System-2 Escalation:** `llmEscalator.ts` is disabled unless `llm` is explicitly configured by the user. When enabled, we recommend pointing `endpoint` to a local Ollama instance (`http://localhost:11434/v1/chat/completions`).
4. **No Telemetry:** This package collects zero analytics, crash reports, or usage metrics.

## Reporting a Vulnerability

Please report security issues privately via GitHub Security Advisories on `yoursamitgupta/playwright-heal-fast` rather than opening a public issue.
