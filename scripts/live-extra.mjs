// Everything the app talks to that live-check.mjs does not cover, in one run, with a clear PASS / WARN / FAIL for each:
// Litecoin, Dogecoin and XRP; every coin id in the coin list (is it priced?); the servers of the 7 exchanges; Polar and Telegram.
// Run on a computer with internet:  npm run live-extra     (or the "Verify live data" GitHub Action, which prints a summary table)
import fs from 'node:fs';

import { COINS } from '../dist/renderer/core/market.js';
import { loadPortfolio } from '../dist/renderer/core/portfolio.js';
import { fetchPrices } from '../dist/renderer/core/prices.js';

const rows = [];
const add = (area, name, status, detail = '') => {
  rows.push({ area, name, status, detail });
  console.log(`  ${status.padEnd(4)} ${area.padEnd(10)} ${name.padEnd(28)} ${detail}`);
};
const timeout = (ms) => AbortSignal.timeout(ms);

console.log('\nNetworks (balances through the app’s own data layer)');
const wallets = [
  { id: 'ltc', label: 'Litecoin', address: 'MGxNPPB7eBoWPUaprtX9v9CXJZoD2465zN', kind: 'litecoin', addedAt: 0 },
  { id: 'doge', label: 'Dogecoin', address: 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L', kind: 'dogecoin', addedAt: 0 },
  { id: 'xrp', label: 'XRP', address: 'rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh', kind: 'xrp', addedAt: 0 },
];
try {
  const snap = await loadPortfolio({ wallets, customTokens: [] });
  for (const w of wallets) {
    const c = snap.chains.find((x) => x.walletId === w.id);
    if (!c) add('network', w.label, 'FAIL', 'no answer at all');
    else if (!c.ok) add('network', w.label, 'FAIL', c.error ?? 'error');
    else add('network', w.label, 'PASS', c.holdings.length ? `${c.holdings.map((h) => `${h.amount} ${h.symbol}`).join(', ')}` : 'answered (this address is empty or the example address changed)');
  }
} catch (e) {
  for (const w of wallets) add('network', w.label, 'FAIL', String(e?.message ?? e));
}

console.log('\nCoin list (every id must have a price)');
try {
  const { prices, failed } = await fetchPrices(COINS.map((c) => `coingecko:${c.id}`));
  const bad = COINS.filter((c) => !(prices.get(`coingecko:${c.id}`)?.price > 0));
  if (failed && bad.length === COINS.length) add('coins', 'price service', 'FAIL', 'the price service did not answer');
  else if (bad.length === 0) add('coins', `${COINS.length} coins`, 'PASS', 'all priced');
  else {
    add('coins', `${COINS.length} coins`, 'FAIL', `${bad.length} without a price`);
    console.log(`\n  NO PRICE FOR: ${bad.map((c) => `${c.symbol} (${c.id})`).join(', ')}\n`);
    rows.push({ area: 'coins', name: 'ids without a price', status: 'INFO', detail: bad.map((c) => `${c.symbol}=${c.id}`).join(' ') });
  }
} catch (e) {
  add('coins', 'price service', 'FAIL', String(e?.message ?? e));
}

console.log('\nServers (public pages only: no key is used)');
const probes = [
  ['exchange', 'Binance', 'https://api.binance.com/api/v3/ping'],
  ['exchange', 'Coinbase', 'https://api.coinbase.com/v2/time'],
  ['exchange', 'Kraken', 'https://api.kraken.com/0/public/Time'],
  ['exchange', 'Bybit', 'https://api.bybit.com/v5/market/time'],
  ['exchange', 'OKX', 'https://www.okx.com/api/v5/public/time'],
  ['exchange', 'KuCoin', 'https://api.kucoin.com/api/v1/timestamp'],
  ['exchange', 'BtcTurk', 'https://api.btcturk.com/api/v2/server/exchangeinfo'],
  ['service', 'Historical prices', 'https://coins.llama.fi/prices/historical/1700000000/coingecko:bitcoin?searchWidth=12h'],
];
for (const [area, name, url] of probes) {
  try {
    const r = await fetch(url, { signal: timeout(15000), headers: { accept: 'application/json' } });
    // 403 / 451: the server answered but does not serve this location (for example GitHub's US servers): not a problem of the app
    if (r.ok) add(area, name, 'PASS', `HTTP ${r.status}`);
    else if (r.status === 403 || r.status === 451) add(area, name, 'WARN', `HTTP ${r.status}: the server is up but refuses this location`);
    else add(area, name, 'FAIL', `HTTP ${r.status}`);
  } catch (e) {
    add(area, name, 'FAIL', String(e?.cause?.code ?? e?.message ?? e));
  }
}
// Polar: a made-up key must be answered with "not found" / "invalid", which proves the endpoint and its shape are right
try {
  const r = await fetch('https://api.polar.sh/v1/customer-portal/license-keys/validate', { method: 'POST', signal: timeout(15000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: 'HOLDSIGHT-TEST-0000-0000', organization_id: '00000000-0000-4000-8000-000000000000' }) });
  add('service', 'Polar license check', r.status === 404 || r.status === 422 ? 'PASS' : 'WARN', `HTTP ${r.status} for a made-up key (404 or 422 is the expected answer)`);
} catch (e) {
  add('service', 'Polar license check', 'FAIL', String(e?.message ?? e));
}
// Telegram: some cloud servers cannot reach it at all, so a failure here is only a warning (the real test is Pro > Phone alerts > Send test message on your own computer)
try {
  const r = await fetch('https://api.telegram.org/bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/getMe', { signal: timeout(20000) });
  add('service', 'Telegram', r.status === 401 || r.status === 404 ? 'PASS' : 'WARN', `HTTP ${r.status} for a made-up token (401 or 404 is the expected answer)`);
} catch (e) {
  add('service', 'Telegram', 'WARN', `not reachable from this GitHub server (${e?.cause?.code ?? e?.message ?? e}); this does not say anything about your computer`);
}

const fails = rows.filter((r) => r.status === 'FAIL').length;
const warns = rows.filter((r) => r.status === 'WARN').length;
console.log(`\n${fails === 0 ? 'Everything the app needs from the internet answered.' : `${fails} check(s) failed.`} (${warns} warning(s))`);

if (process.env.GITHUB_STEP_SUMMARY) {
  const icon = { PASS: '✅', WARN: '⚠️', FAIL: '❌', INFO: 'ℹ️' };
  const passes = rows.filter((r) => r.status === 'PASS');
  const shown = rows.filter((r) => r.status !== 'PASS');
  const table = ['| | Area | Check | Detail |', '|---|---|---|---|', ...shown.map((r) => `| ${icon[r.status]} | ${r.area} | ${r.name} | ${String(r.detail).replace(/\|/g, '/').slice(0, 600)} |`)].join('\n');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## ZimoLedger live check (extra)\n\n${fails === 0 ? '**All good.**' : `**${fails} failed: send a screenshot of this page.**`} ✅ ${passes.length} passed${passes.length ? `: ${passes.map((r) => r.name).join(', ')}` : ''}.\n\n${shown.length ? table : ''}\n`);
}
process.exit(fails === 0 ? 0 : 1);
