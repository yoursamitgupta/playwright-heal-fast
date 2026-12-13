import type { Page } from '@playwright/test';
import type { InteractiveElement } from '../types.js';

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const CARD_RE = /\b(?:\d[ -]*?){13,19}\b/g;
const SSN_RE = /\b\d{3}-\d{2}-\d{4}\b/g;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;

/**
 * Redact common PII/secrets (emails, cards, SSNs, JWTs) from captured DOM strings.
 */
export function redactText(value: string): string {
  return value
    .replace(JWT_RE, '[REDACTED_TOKEN]')
    .replace(EMAIL_RE, '[REDACTED_EMAIL]')
    .replace(SSN_RE, '[REDACTED_SSN]')
    .replace(CARD_RE, '[REDACTED_CARD]')
    .trim();
}

export function sanitizeElement(el: InteractiveElement, redactPII = true): InteractiveElement {
  if (!redactPII)
    return el;
  const redactOpt = (v?: string) => (v ? redactText(v) : undefined);
  return {
    ...el,
    ariaLabel: redactOpt(el.ariaLabel),
    placeholder: redactOpt(el.placeholder),
    text: redactOpt(el.text),
  };
}

/**
 * Capture a lightweight, PII-redacted interactive DOM map from the current Playwright page.
 */
export async function captureInteractiveDom(page: Page, redactPII = true): Promise<InteractiveElement[]> {
  const raw = await page.evaluate((): InteractiveElement[] => {
    const doc = (globalThis as unknown as { document: Document }).document;
    const INTERACTIVE_SELECTOR = [
      'a[href]',
      'button',
      'input',
      'select',
      'textarea',
      '[role="button"]',
      '[role="link"]',
      '[role="textbox"]',
      '[role="checkbox"]',
      '[role="radio"]',
      '[role="combobox"]',
      '[role="menuitem"]',
      '[role="tab"]',
      '[data-testid]',
      '[aria-label]',
    ].join(',');

    const implicitRole = (el: Element): string | undefined => {
      const explicit = el.getAttribute('role');
      if (explicit)
        return explicit;
      const tag = el.tagName.toLowerCase();
      if (tag === 'button')
        return 'button';
      if (tag === 'a' && el.hasAttribute('href'))
        return 'link';
      if (tag === 'select')
        return 'combobox';
      if (tag === 'textarea')
        return 'textbox';
      if (tag === 'input') {
        const type = (el.getAttribute('type') || 'text').toLowerCase();
        if (type === 'submit' || type === 'button' || type === 'reset')
          return 'button';
        if (type === 'checkbox')
          return 'checkbox';
        if (type === 'radio')
          return 'radio';
        return 'textbox';
      }
      return undefined;
    };

    const buildCssPath = (el: Element): string => {
      const testId = el.getAttribute('data-testid');
      if (testId)
        return `[data-testid="${testId.replace(/"/g, '\\"')}"]`;
      const id = el.getAttribute('id');
      if (id)
        return `#${id}`;
      const parts: string[] = [];
      let cur: Element | null = el;
      for (let depth = 0; cur && cur.nodeType === 1 && depth < 4; depth++) {
        const tag = cur.tagName.toLowerCase();
        if (tag === 'body' || tag === 'html')
          break;
        let part = tag;
        const parentEl: Element | null = cur.parentElement;
        if (parentEl) {
          const sameTag = Array.from(parentEl.children).filter(c => c.tagName === cur!.tagName);
          if (sameTag.length > 1)
            part += `:nth-of-type(${sameTag.indexOf(cur) + 1})`;
        }
        parts.unshift(part);
        cur = parentEl;
      }
      return parts.join(' > ') || el.tagName.toLowerCase();
    };

    const getHierarchy = (el: Element): string[] => {
      const chain: string[] = [];
      let cur: Element | null = el.parentElement;
      for (let i = 0; cur && i < 4; i++) {
        const tag = cur.tagName.toLowerCase();
        if (tag === 'html')
          break;
        chain.unshift(tag);
        cur = cur.parentElement;
      }
      return chain;
    };

    const nodes = Array.from(doc.querySelectorAll(INTERACTIVE_SELECTOR));
    const seen = new Set<Element>();
    const results: InteractiveElement[] = [];
    for (const el of nodes) {
      if (seen.has(el))
        continue;
      seen.add(el);
      const tag = el.tagName.toLowerCase();
      const inputType = tag === 'input' ? (el.getAttribute('type') || 'text').toLowerCase() : undefined;
      const rawText = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      results.push({
        tag,
        role: implicitRole(el),
        ariaLabel: el.getAttribute('aria-label') || undefined,
        testId: el.getAttribute('data-testid') || undefined,
        id: el.getAttribute('id') || undefined,
        name: el.getAttribute('name') || undefined,
        placeholder: el.getAttribute('placeholder') || undefined,
        type: inputType,
        text: inputType === 'password' ? undefined : rawText || undefined,
        hierarchy: getHierarchy(el),
        cssPath: buildCssPath(el),
      });
    }
    return results;
  });

  return raw.map(el => sanitizeElement(el, redactPII));
}
