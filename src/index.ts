export type {
  HealCandidate,
  HealLockEntry,
  HealOptions,
  InteractiveElement,
  LlmConfig,
  PlaywrightLocatorMethod,
} from './types.js';

export { captureInteractiveDom, redactText, sanitizeElement } from './snapshot/domCapturer.js';
export {
  buildPlaywrightSelector,
  healSelectorDeterministic,
  levenshteinSimilarity,
  rankSelectorCandidates,
  tokenize,
} from './matcher/deterministicHealer.js';
export { escalateToLlm } from './matcher/llmEscalator.js';
export {
  createHealingTest,
  expect,
  formatHealDiffSummary,
  healFailedSelector,
  resolveCandidateLocator,
  test,
  wrapPageWithHealing,
  writeHealLockfile,
} from './fixture.js';
