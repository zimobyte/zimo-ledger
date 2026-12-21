import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findLookalike, readToken, readAddress } from '../dist/renderer/core/safety.js';

test('lookalike address is caught, the real one is not', () => {
  const real = { address: '0xabc' + '1'.repeat(33) + 'beef' };
  assert.equal(findLookalike('0xabc' + '2'.repeat(33) + 'beef', [real]), real);
  assert.equal(findLookalike(real.address, [real]), null);
});
test('missing data is unknown, never clean', () => {
  assert.equal(readToken(undefined).verdict, 'unknown');
  assert.equal(readAddress({}).verdict, 'unknown');
  assert.equal(readToken({ is_open_source: '1', is_honeypot: '1' }).verdict, 'danger');
});

test('fake link and clipboard twin are caught', async () => {
  const { urlFindings, looksLikeSecret } = await import('../dist/renderer/core/links.js');
  assert.ok(urlFindings('https://uniswap-claim.com').some((f) => f.sev === 'danger'));
  assert.equal(urlFindings('https://uniswap.org').length, 0);
  assert.equal(looksLikeSecret('hello world'), false);
  const { default: clip } = await import('../electron/clipboard-check.cjs');
  const seen = [];
  assert.equal(clip.checkClip('0xabc' + '1'.repeat(33) + 'beef', seen), null);
  assert.ok(clip.checkClip('0xabc' + '2'.repeat(33) + 'beef', seen));
});
test('unlimited approval to an untrusted wallet is dangerous', async () => {
  const { assessApproval } = await import('../dist/renderer/core/approvals.js');
  assert.equal(assessApproval({ unlimited: true, info: { is_contract: 0 }, tokenMalicious: false }).level, 'danger');
});

test('watched token and phone alert rules', async () => {
  const { worsened } = await import('../dist/renderer/core/safety.js');
  assert.deepEqual(worsened({ reasons: [], liquidity: 100 }, { verdict: 'clean', reasons: [], liquidity: 10 }), ['liquidity fell']);
  assert.deepEqual(worsened({ reasons: [] }, { verdict: 'unknown', reasons: [] }), []);
  const { default: phone } = await import('../electron/phone.cjs');
  assert.ok(phone.phoneRequest('https://discord.com/api/webhooks/1/abc', 'x'));
  assert.equal(phone.phoneRequest('https://evil.example/api/webhooks/1/abc', 'x'), null);
});

test('thin or brand-new pools make a clean token cautious', async () => {
  const { readPools } = await import('../dist/renderer/core/safety.js');
  const now = Date.now();
  const clean = { verdict: 'clean', reasons: [] };
  assert.equal(readPools(clean, [{ liquidity: { usd: 500 }, pairCreatedAt: now - 9e8 }], now).reasons.includes('low_liquidity'), true);
  assert.equal(readPools(clean, [{ liquidity: { usd: 9e6 }, pairCreatedAt: now - 3600_000 }], now).reasons.includes('new_pool'), true);
  assert.equal(readPools(clean, [{ liquidity: { usd: 9e6 }, pairCreatedAt: now - 9e9 }], now).verdict, 'clean');
  assert.equal(readPools({ verdict: 'unknown', reasons: [] }, [], now).verdict, 'unknown');
});
