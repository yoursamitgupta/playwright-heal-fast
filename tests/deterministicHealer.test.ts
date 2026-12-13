import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlaywrightSelector,
  healSelectorDeterministic,
  levenshteinSimilarity,
  tokenize,
} from '../src/matcher/deterministicHealer.js';
import type { InteractiveElement } from '../src/types.js';

const sampleDom: InteractiveElement[] = [
  {
    tag: 'input',
    role: 'textbox',
    ariaLabel: 'Customer Email',
    testId: 'customer-email-input',
    placeholder: 'Email address',
    hierarchy: ['main', 'form'],
    cssPath: '[data-testid="customer-email-input"]',
  },
  {
    tag: 'input',
    role: 'textbox',
    ariaLabel: 'Promo Code',
    testId: 'promo-code-input',
    placeholder: 'Enter promo code',
    hierarchy: ['main', 'form'],
    cssPath: '[data-testid="promo-code-input"]',
  },
  {
    tag: 'button',
    role: 'button',
    ariaLabel: 'Complete Order',
    text: 'Complete Order',
    hierarchy: ['main', 'form'],
    cssPath: 'form > button',
  },
];

describe('deterministicHealer', () => {
  it('tokenizes camelCase, snake_case, and kebab-case consistently', () => {
    assert.deepEqual(tokenize('#submitOrderBtn_primary'), ['submit', 'order', 'primary']);
  });

  it('computes Levenshtein similarity', () => {
    assert.equal(levenshteinSimilarity('checkout', 'checkout'), 1);
    assert.ok(levenshteinSimilarity('checkout', 'checkouts') > 0.85);
  });

  it('heals broken ID selector to getByTestId in <15ms', () => {
    const result = healSelectorDeterministic('#customer-email-field', sampleDom, { threshold: 0.72 });
    assert.ok(result);
    assert.equal(result.selector, "getByTestId('customer-email-input')");
    assert.equal(result.source, 'system1');
    assert.ok(result.latencyMs < 15, `Expected <15ms, got ${result.latencyMs}ms`);
  });

  it('heals broken button selector to getByRole when testId is absent', () => {
    const result = healSelectorDeterministic('button#complete-order', sampleDom, { threshold: 0.72 });
    assert.ok(result);
    assert.equal(result.selector, "getByRole('button', { name: 'Complete Order' })");
  });

  it('returns null when confidence is below threshold', () => {
    const result = healSelectorDeterministic('#completely-unrelated-widget', sampleDom, { threshold: 0.78 });
    assert.equal(result, null);
  });

  it('builds resilient Playwright selectors in priority order', () => {
    assert.equal(buildPlaywrightSelector(sampleDom[0]).method, 'getByTestId');
    assert.equal(buildPlaywrightSelector(sampleDom[2]).method, 'getByRole');
  });
});
