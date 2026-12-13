import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { redactText, sanitizeElement } from '../src/snapshot/domCapturer.js';

describe('domCapturer PII redaction', () => {
  it('redacts emails, cards, SSNs, and JWTs', () => {
    const raw = 'User alice@example.com SSN 123-45-6789 Card 4111-1111-1111-1111 token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature123';
    const cleaned = redactText(raw);
    assert.ok(!cleaned.includes('alice@example.com'));
    assert.ok(!cleaned.includes('123-45-6789'));
    assert.ok(!cleaned.includes('4111-1111-1111-1111'));
    assert.ok(!cleaned.includes('eyJhbGciOiJIUzI1NiJ9'));
    assert.ok(cleaned.includes('[REDACTED_EMAIL]'));
    assert.ok(cleaned.includes('[REDACTED_SSN]'));
    assert.ok(cleaned.includes('[REDACTED_CARD]'));
    assert.ok(cleaned.includes('[REDACTED_TOKEN]'));
  });

  it('sanitizes InteractiveElement text and ariaLabel when redactPII is true', () => {
    const el = sanitizeElement({
      tag: 'button',
      role: 'button',
      ariaLabel: 'Pay with alice@example.com',
      text: 'Email alice@example.com',
      hierarchy: ['form'],
      cssPath: 'button',
    }, true);
    assert.equal(el.ariaLabel, 'Pay with [REDACTED_EMAIL]');
    assert.equal(el.text, 'Email [REDACTED_EMAIL]');
  });
});
