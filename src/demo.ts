import http from 'node:http';
import { chromium } from '@playwright/test';
import { wrapPageWithHealing, formatHealDiffSummary } from './fixture.js';
import type { HealLockEntry } from './types.js';

const V2_CHECKOUT_HTML = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Checkout v2 (Mutated DOM)</title></head>
<body>
  <main>
    <h1>Checkout</h1>
    <form id="order-form-v2">
      <input type="text" data-testid="customer-email-input" aria-label="Customer Email" placeholder="Email address" />
      <input type="text" data-testid="promo-code-input" aria-label="Promo Code" placeholder="Enter promo code" />
      <button type="submit" data-testid="complete-order-btn" aria-label="Complete Order">Complete Order</button>
    </form>
  </main>
</body>
</html>`;

async function runDemo() {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(V2_CHECKOUT_HTML);
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const url = `http://127.0.0.1:${port}/`;

  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  try {
    const page = await browser.newPage();
    const recorded: HealLockEntry[] = [];
    const healingPage = wrapPageWithHealing(page, { actionTimeoutMs: 600, threshold: 0.72 }, recorded);

    await healingPage.goto(url);

    // v1 selectors that broke in v2 (changed IDs/classes, preserved semantic cues)
    await healingPage.locator('#customer_email').fill('alex@example.com');
    await healingPage.locator('#promo-code').fill('SAVE20');
    await healingPage.locator('button#complete-order').click();

    // eslint-disable-next-line no-console
    console.log('\nplaywright-heal-fast Demo Report (v1 broken -> v2 healed):\n');
    // eslint-disable-next-line no-console
    console.table(recorded.map(r => ({
      original: r.originalSelector,
      healed: r.healedSelector,
      confidence: r.confidence.toFixed(2),
      source: r.source,
      latencyMs: `${r.latencyMs.toFixed(2)}ms`,
    })));
    // eslint-disable-next-line no-console
    console.log(formatHealDiffSummary(recorded));
  } finally {
    await browser.close();
    server.close();
  }
}

runDemo().catch(err => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
