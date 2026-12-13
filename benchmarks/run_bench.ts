import { healSelectorDeterministic } from '../src/matcher/deterministicHealer.js';
import type { InteractiveElement } from '../src/types.js';

function buildSyntheticDom(size: number): InteractiveElement[] {
  const items: InteractiveElement[] = [];
  for (let i = 0; i < size; i++) {
    items.push({
      tag: i % 3 === 0 ? 'button' : 'input',
      role: i % 3 === 0 ? 'button' : 'textbox',
      ariaLabel: `Field Label ${i}`,
      testId: `widget-item-${i}`,
      text: `Action ${i}`,
      hierarchy: ['main', 'section', 'form'],
      cssPath: `[data-testid="widget-item-${i}"]`,
    });
  }
  items.push({
    tag: 'button',
    role: 'button',
    ariaLabel: 'Complete Order',
    testId: 'complete-order-btn',
    text: 'Complete Order',
    hierarchy: ['main', 'form'],
    cssPath: '[data-testid="complete-order-btn"]',
  });
  return items;
}

function percentile(sorted: number[], p: number): number {
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

const sizes = [25, 100, 250];
const rows: string[] = [
  '| Interactive DOM Elements | Iterations | p50 Latency | p95 Latency | Network Calls |',
  '|---:|---:|---:|---:|---:|',
];

for (const size of sizes) {
  const dom = buildSyntheticDom(size);
  const latencies: number[] = [];
  const iterations = 100;
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    const res = healSelectorDeterministic('button#complete-order', dom, { threshold: 0.72 });
    const dt = performance.now() - t0;
    if (!res)
      throw new Error('Expected heal match');
    latencies.push(dt);
  }
  latencies.sort((a, b) => a - b);
  const p50 = percentile(latencies, 50).toFixed(3);
  const p95 = percentile(latencies, 95).toFixed(3);
  rows.push(`| ${size} | ${iterations} | ${p50} ms | ${p95} ms | 0 |`);
}

// eslint-disable-next-line no-console
console.log(rows.join('\n'));
