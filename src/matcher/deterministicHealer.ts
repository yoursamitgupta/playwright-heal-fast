import type { HealCandidate, InteractiveElement, PlaywrightLocatorMethod } from '../types.js';

const STOP_WORDS = new Set(['btn', 'button', 'input', 'field', 'form', 'div', 'span', 'the', 'a', 'an']);

/**
 * Split camelCase, snake_case, kebab-case, and selector punctuation into normalized tokens.
 */
export function tokenize(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(t => t.length > 0 && !STOP_WORDS.has(t));
}

export function levenshteinSimilarity(a: string, b: string): number {
  const s1 = a.toLowerCase();
  const s2 = b.toLowerCase();
  if (s1 === s2)
    return 1;
  if (!s1.length || !s2.length)
    return 0;

  const dp: number[] = Array.from({ length: s2.length + 1 }, (_, j) => j);
  for (let i = 1; i <= s1.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= s2.length; j++) {
      const temp = dp[j];
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return 1 - dp[s2.length] / Math.max(s1.length, s2.length);
}

interface ParsedSelectorHint {
  tokens: string[];
  expectedTag?: string;
  expectedRole?: string;
  attrHints: string[];
}

function parseSelectorHint(selector: string): ParsedSelectorHint {
  const attrHints: string[] = [];
  let expectedRole: string | undefined;
  let expectedTag: string | undefined;

  const roleMatch = /getByRole\(\s*['"]([^'"]+)['"]/.exec(selector);
  if (roleMatch)
    expectedRole = roleMatch[1].toLowerCase();

  const nameMatch = /name:\s*['"]([^'"]+)['"]/.exec(selector);
  if (nameMatch)
    attrHints.push(nameMatch[1]);

  const attrValueRe = /\[(?:data-testid|name|placeholder|aria-label|id)=['"]?([^'"\]]+)['"]?\]/g;
  for (const m of selector.matchAll(attrValueRe))
    attrHints.push(m[1]);

  const tagMatch = /^([a-z][a-z0-9]*)/i.exec(selector.trim());
  if (tagMatch && !selector.trim().startsWith('getBy'))
    expectedTag = tagMatch[1].toLowerCase();

  if (expectedTag === 'button' && !expectedRole)
    expectedRole = 'button';
  if ((expectedTag === 'input' || expectedTag === 'textarea') && !expectedRole)
    expectedRole = 'textbox';

  const tokens = tokenize(selector);
  return { tokens, expectedTag, expectedRole, attrHints };
}

function scoreElement(hint: ParsedSelectorHint, el: InteractiveElement): number {
  const candidateStrings = [
    el.ariaLabel,
    el.testId,
    el.name,
    el.placeholder,
    el.id,
    el.text,
  ].filter((v): v is string => Boolean(v));

  const candidateTokens = new Set(candidateStrings.flatMap(tokenize));
  if (hint.tokens.length === 0 || candidateTokens.size === 0)
    return 0;

  let matchedTokens = 0;
  let fuzzyScoreSum = 0;
  for (const ht of hint.tokens) {
    if (candidateTokens.has(ht)) {
      matchedTokens++;
      fuzzyScoreSum += 1;
      continue;
    }
    let best = 0;
    for (const ct of candidateTokens) {
      const sim = levenshteinSimilarity(ht, ct);
      if (sim > best)
        best = sim;
    }
    if (best >= 0.72) {
      matchedTokens += best;
      fuzzyScoreSum += best;
    }
  }

  const tokenRecall = matchedTokens / hint.tokens.length;
  const fuzzyAvg = fuzzyScoreSum / hint.tokens.length;

  let roleBonus = 0;
  if (hint.expectedRole && el.role === hint.expectedRole)
    roleBonus = 0.12;
  else if (hint.expectedTag && el.tag === hint.expectedTag)
    roleBonus = 0.08;

  let attrBonus = 0;
  for (const ah of hint.attrHints) {
    for (const cs of candidateStrings) {
      const sim = levenshteinSimilarity(ah, cs);
      if (sim > attrBonus)
        attrBonus = sim * 0.15;
    }
  }

  const rawScore = 0.55 * tokenRecall + 0.30 * fuzzyAvg + roleBonus + attrBonus;
  return Math.min(1, Number(rawScore.toFixed(4)));
}

/**
 * Format the most resilient Playwright locator string for a matched InteractiveElement.
 */
export function buildPlaywrightSelector(el: InteractiveElement): { selector: string; method: PlaywrightLocatorMethod } {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  if (el.testId)
    return { selector: `getByTestId('${esc(el.testId)}')`, method: 'getByTestId' };
  const accessibleName = el.ariaLabel || el.text;
  if (el.role && accessibleName)
    return { selector: `getByRole('${esc(el.role)}', { name: '${esc(accessibleName)}' })`, method: 'getByRole' };
  if (el.text)
    return { selector: `getByText('${esc(el.text)}')`, method: 'getByText' };
  return { selector: el.cssPath, method: 'locator' };
}

/**
 * Rank all interactive elements against a failed selector and return the top match (regardless of threshold).
 */
export function rankSelectorCandidates(
  failedSelector: string,
  elements: InteractiveElement[],
): HealCandidate | null {
  const start = performance.now();
  if (elements.length === 0)
    return null;

  const hint = parseSelectorHint(failedSelector);
  let bestEl: InteractiveElement | null = null;
  let bestScore = -1;

  for (const el of elements) {
    const score = scoreElement(hint, el);
    if (score > bestScore) {
      bestScore = score;
      bestEl = el;
    }
  }

  if (!bestEl || bestScore <= 0)
    return null;

  const { selector, method } = buildPlaywrightSelector(bestEl);
  const latencyMs = Number((performance.now() - start).toFixed(3));
  return {
    selector,
    playwrightMethod: method,
    confidence: bestScore,
    source: 'system1',
    latencyMs,
    element: bestEl,
  };
}

/**
 * System-1 deterministic healer (<15ms, zero network calls).
 */
export function healSelectorDeterministic(
  failedSelector: string,
  elements: InteractiveElement[],
  options: { threshold?: number } = {},
): HealCandidate | null {
  const threshold = options.threshold ?? 0.78;
  const best = rankSelectorCandidates(failedSelector, elements);
  if (!best || best.confidence < threshold)
    return null;
  return best;
}
