import http from 'node:http';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { escalateToLlm } from '../src/matcher/llmEscalator.js';
import type { InteractiveElement } from '../src/types.js';

describe('llmEscalator', () => {
  it('calls OpenAI-compatible endpoint and maps returned index to Playwright locator', async () => {
    const server = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        choices: [{ message: { content: '{"index": 1, "confidence": 0.88}' } }],
      }));
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;

    try {
      const elements: InteractiveElement[] = [
        { tag: 'button', role: 'button', text: 'Cancel', hierarchy: ['form'], cssPath: '#cancel' },
        { tag: 'button', role: 'button', testId: 'pay-now-btn', text: 'Pay Now', hierarchy: ['form'], cssPath: '#pay' },
      ];
      const healed = await escalateToLlm('#submit-checkout', elements, {
        endpoint: `http://127.0.0.1:${port}/v1/chat/completions`,
        model: 'qwen2.5-coder:3b',
      });
      assert.ok(healed);
      assert.equal(healed.source, 'system2');
      assert.equal(healed.selector, "getByTestId('pay-now-btn')");
      assert.equal(healed.confidence, 0.88);
    } finally {
      server.close();
    }
  });
});
