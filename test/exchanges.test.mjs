import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { afterEach, describe, it } from 'node:test';

import { EXCHANGES, binanceSymbol, coinbaseJwt, credentialsLookValid, fetchBalances, krakenSymbol, normalizePem, pemToPkcs8, signBinance, signBtcturk, signBybit, signKraken, signKucoin, signOkx } from '../dist/renderer/core/exchanges.js';
import { setFetch } from '../dist/renderer/core/http.js';

afterEach(() => setFetch(null));
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const NOW = 1_700_000_000_000;

describe('request signing', () => {
  it('Binance matches the example in its own documentation', async () => {
    const secret = 'NhqPtmdSJYdKjVHjA7PZj4Mge3R5YNiP1e3UZjInClVN65XAbvqqM6A7H5fATj0j';
    const q = 'symbol=LTCBTC&side=BUY&type=LIMIT&timeInForce=GTC&quantity=1&price=0.1&recvWindow=5000&timestamp=1499827319559';
    assert.equal(await signBinance(secret, q), 'c8db56825ae71d6d79447849e617115f4a920fa2acdcab2b053c4b2838bd6b71');
  });
  it('Kraken: SHA-512 HMAC over the path and the SHA-256 of nonce + body', async () => {
    const secret = 'kQH5HW/8p1uGOVjbgWA7FunAmGO8lsSUXNsu3eow76sz84Q18fWxnyRzBHCd3pd5nE9qa99HAZtuZuj6F1huXg==';
    const nonce = '1616492376594';
    const body = 'nonce=1616492376594&ordertype=limit&pair=XBTUSD&price=37500&type=buy&volume=1.25';
    const digest = crypto.createHash('sha256').update(nonce + body).digest();
    const expected = crypto.createHmac('sha512', Buffer.from(secret, 'base64')).update(Buffer.concat([Buffer.from('/0/private/AddOrder'), digest])).digest('base64');
    assert.equal(await signKraken(secret, '/0/private/AddOrder', nonce, body), expected);
    assert.ok(expected.startsWith('4/dpxb3iT4tp/ZCVEwSnEsLxx0bqyhLpdfOpc6fn7OR8+UClSV5n')); // the start agrees with Kraken's published example
  });
  it('Bybit, OKX, KuCoin and BtcTurk follow their documented recipes', async () => {
    const h = (alg, key, data) => crypto.createHmac(alg, key).update(data);
    assert.equal(await signBybit('s3cret', '1700', 'KEY', '10000', 'accountType=UNIFIED'), h('sha256', 's3cret', '1700KEY10000accountType=UNIFIED').digest('hex'));
    assert.equal(await signOkx('s3cret', '2023-11-14T22:13:20.000Z', 'GET', '/api/v5/account/balance'), h('sha256', 's3cret', '2023-11-14T22:13:20.000ZGET/api/v5/account/balance').digest('base64'));
    assert.equal(await signKucoin('s3cret', '1700', 'GET', '/api/v1/accounts'), h('sha256', 's3cret', '1700GET/api/v1/accounts').digest('base64'));
    const bt = Buffer.from('a-binary-secret').toString('base64');
    assert.equal(await signBtcturk(bt, 'PUBKEY', '1700'), h('sha256', Buffer.from(bt, 'base64'), 'PUBKEY1700').digest('base64'));
  });
});

describe('Coinbase signed token', () => {
  it('turns the SEC1 key Coinbase gives into one Web Crypto accepts, and signs a token the public key verifies', async () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const sec1 = privateKey.export({ type: 'sec1', format: 'pem' });
    const jsonStyle = sec1.replace(/\n/g, '\\n'); // the JSON download writes line breaks as \n
    assert.ok(normalizePem(jsonStyle).includes('\n'));
    assert.ok(pemToPkcs8(sec1).length > 100);
    const jwt = await coinbaseJwt('organizations/o/apiKeys/k', jsonStyle, 'GET', 'api.coinbase.com', '/api/v3/brokerage/accounts', NOW);
    const [h, p, s] = jwt.split('.');
    const header = JSON.parse(Buffer.from(h, 'base64url'));
    const payload = JSON.parse(Buffer.from(p, 'base64url'));
    assert.deepEqual([header.alg, header.kid, header.typ], ['ES256', 'organizations/o/apiKeys/k', 'JWT']);
    assert.deepEqual([payload.iss, payload.sub, payload.uri, payload.exp - payload.nbf], ['cdp', 'organizations/o/apiKeys/k', 'GET api.coinbase.com/api/v3/brokerage/accounts', 120]);
    assert.equal(crypto.verify('sha256', Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')), true);
  });
});

describe('names', () => {
  it('Kraken and Binance special names become normal symbols', () => {
    assert.deepEqual(['XXBT', 'XETH', 'DOT.S', 'ETH2.S', 'XBT.M', 'ZUSD', 'ADA'].map(krakenSymbol), ['BTC', 'ETH', 'DOT', 'ETH', 'BTC', 'USD', 'ADA']);
    assert.deepEqual(['LDBTC', 'LDUSDT', 'LDO', 'BTC'].map(binanceSymbol), ['BTC', 'USDT', 'LDO', 'BTC']);
  });
});

describe('what a person pastes is checked before anything is sent', () => {
  it('rejects empty, spaced and mangled values', () => {
    assert.equal(credentialsLookValid('binance', { key: 'abcdef123456', secret: 'secret123456' }), true);
    assert.equal(credentialsLookValid('binance', { key: 'has space 123', secret: 'secret123456' }), false);
    assert.equal(credentialsLookValid('binance', { key: '', secret: '' }), false);
    assert.equal(credentialsLookValid('okx', { key: 'abcdef123456', secret: 'secret123456' }), false); // needs a passphrase
    assert.equal(credentialsLookValid('okx', { key: 'abcdef123456', secret: 'secret123456', pass: 'pw' }), true);
    assert.equal(credentialsLookValid('kraken', { key: 'abcdef123456', secret: 'not base64 !!' }), false);
    assert.equal(credentialsLookValid('coinbase', { key: 'organizations/x/apiKeys/y', secret: 'nonsense' }), false);
    assert.equal(credentialsLookValid('nope', { key: 'abcdef123456', secret: 'secret123456' }), false);
  });
  it('lists exactly the exchanges whose servers the app may contact', () => {
    assert.deepEqual(EXCHANGES.map((e) => e.host).sort(), ['api.binance.com', 'api.bybit.com', 'api.btcturk.com', 'api.coinbase.com', 'api.kraken.com', 'api.kucoin.com', 'www.okx.com'].sort());
  });
});

describe('reading balances', () => {
  const C = { key: 'abcdef123456', secret: 'secret123456' };
  const calls = [];
  const record = (answers) => setFetch(async (url, init) => {
    calls.push({ url: String(url), headers: init?.headers ?? {}, method: init?.method ?? 'GET' });
    const hit = answers.find(([part]) => String(url).includes(part));
    return hit ? hit[1]() : json({}, 404);
  });

  it('Binance: free + locked, earn coins folded in, permission warning, key only in the header', async () => {
    calls.length = 0;
    record([
      ['/api/v3/account', () => json({ balances: [{ asset: 'BTC', free: '0.5', locked: '0.25' }, { asset: 'LDETH', free: '2', locked: '0' }, { asset: 'XRP', free: '0', locked: '0' }] })],
      ['apiRestrictions', () => json({ enableWithdrawals: true })],
    ]);
    const r = await fetchBalances('binance', C, NOW);
    assert.deepEqual(r, { ok: true, balances: [{ symbol: 'BTC', amount: 0.75 }, { symbol: 'ETH', amount: 2 }], canWithdraw: true });
    assert.match(calls[0].url, /^https:\/\/api\.binance\.com\/api\/v3\/account\?recvWindow=10000&timestamp=1700000000000&signature=[0-9a-f]{64}$/);
    assert.equal(calls[0].headers['X-MBX-APIKEY'], C.key);
    assert.ok(!calls[0].url.includes(C.secret) && !calls[0].url.includes(C.key));
  });

  it('Kraken: form body with a nonce, signed headers, staking suffixes understood', async () => {
    calls.length = 0;
    record([['/0/private/Balance', () => json({ error: [], result: { XXBT: '0.1', 'DOT.S': '10', ZUSD: '50', XETH: '0' } })]]);
    const r = await fetchBalances('kraken', { key: 'abcdef123456', secret: Buffer.from('s3cret-bytes').toString('base64') }, NOW);
    assert.deepEqual(r.balances, [{ symbol: 'BTC', amount: 0.1 }, { symbol: 'DOT', amount: 10 }, { symbol: 'USD', amount: 50 }]);
    assert.equal(calls[0].method, 'POST');
    assert.deepEqual(Object.keys(calls[0].headers).sort(), ['API-Key', 'API-Sign', 'content-type']);
  });

  it('Kraken: an error in the answer is a bad key, not a crash', async () => {
    record([['/0/private/Balance', () => json({ error: ['EAPI:Invalid key'] })]]);
    assert.deepEqual(await fetchBalances('kraken', { key: 'abcdef123456', secret: Buffer.from('x').toString('base64') }, NOW), { ok: false, reason: 'bad-credentials' });
  });

  it('Bybit: unified wallet, coins summed', async () => {
    record([['wallet-balance?accountType=UNIFIED', () => json({ retCode: 0, result: { list: [{ coin: [{ coin: 'BTC', walletBalance: '1.5' }, { coin: 'USDT', walletBalance: '100' }] }] } })], ['accountType=FUND', () => json({ retCode: 0, result: { list: [{ coin: [{ coin: 'USDT', walletBalance: '20' }] }] } })]]);
    const r = await fetchBalances('bybit', C, NOW);
    assert.deepEqual(r.balances, [{ symbol: 'BTC', amount: 1.5 }, { symbol: 'USDT', amount: 120 }]);
  });

  it('OKX: trading and funding accounts together, passphrase sent', async () => {
    calls.length = 0;
    record([
      ['/api/v5/account/balance', () => json({ code: '0', data: [{ details: [{ ccy: 'ETH', eq: '3' }] }] })],
      ['/api/v5/asset/balances', () => json({ code: '0', data: [{ ccy: 'ETH', bal: '1' }, { ccy: 'USDT', bal: '5' }] })],
    ]);
    const r = await fetchBalances('okx', { ...C, pass: 'pw' }, NOW);
    assert.deepEqual(r.balances, [{ symbol: 'ETH', amount: 4 }, { symbol: 'USDT', amount: 5 }]);
    assert.equal(calls[0].headers['OK-ACCESS-PASSPHRASE'], 'pw');
    assert.equal(calls[0].headers['OK-ACCESS-TIMESTAMP'], new Date(NOW).toISOString());
  });

  it('KuCoin: all account types summed; BtcTurk: data list', async () => {
    record([['/api/v1/accounts', () => json({ code: '200000', data: [{ currency: 'BTC', balance: '0.1', type: 'main' }, { currency: 'BTC', balance: '0.2', type: 'trade' }] })]]);
    assert.deepEqual((await fetchBalances('kucoin', { ...C, pass: 'pw' }, NOW)).balances, [{ symbol: 'BTC', amount: 0.30000000000000004 }]);
    record([['/users/balances', () => json({ success: true, data: [{ asset: 'BTC', balance: '0.4' }, { asset: 'TRY', balance: '1000' }] })]]);
    const b = await fetchBalances('btcturk', { key: 'abcdef123456', secret: Buffer.from('s3cret-bytes').toString('base64') }, NOW);
    assert.deepEqual(b.balances.map((x) => x.symbol), ['BTC', 'TRY']);
  });

  it('Coinbase: follows pages and sends a bearer token', async () => {
    const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    calls.length = 0;
    let page = 0;
    setFetch(async (url, init) => {
      calls.push({ url: String(url), headers: init.headers });
      page++;
      return json(page === 1 ? { accounts: [{ currency: 'BTC', available_balance: { value: '1' }, hold: { value: '0.5' } }], has_next: true, cursor: 'c1' } : { accounts: [{ currency: 'ETH', available_balance: { value: '2' }, hold: { value: '0' } }], has_next: false });
    });
    const r = await fetchBalances('coinbase', { key: 'organizations/x/apiKeys/y', secret: privateKey.export({ type: 'sec1', format: 'pem' }) }, NOW);
    assert.deepEqual(r.balances, [{ symbol: 'BTC', amount: 1.5 }, { symbol: 'ETH', amount: 2 }]);
    assert.match(calls[0].headers.authorization, /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
    assert.match(calls[1].url, /cursor=c1/);
  });

  it('failures are explained in plain categories', async () => {
    setFetch(async () => json({ msg: 'x' }, 401));
    assert.equal((await fetchBalances('binance', C, NOW)).reason, 'bad-credentials');
    setFetch(async () => json({}, 503));
    assert.equal((await fetchBalances('bybit', C, NOW)).reason, 'network');
    setFetch(async () => { throw new Error('offline'); });
    assert.equal((await fetchBalances('btcturk', { key: 'abcdef123456', secret: Buffer.from('longer-secret-bytes').toString('base64') }, NOW)).reason, 'network');
    assert.equal((await fetchBalances('binance', { key: '', secret: '' }, NOW)).reason, 'bad-credentials');
  });
});

import { manualFromExchanges, sanitizeExchanges } from '../dist/renderer/core/exchange-conns.js';

describe('saved connections', () => {
  const conn = { id: 'e1', kind: 'binance', label: 'Main', key: 'abcdef123456', secret: 'secret123456', pass: '', balances: [{ symbol: 'BTC', amount: 1 }, { symbol: 'ETH', amount: 2 }, { symbol: 'WEIRDCOIN', amount: 5 }, { symbol: 'USD', amount: 50 }], syncedAt: 5, error: '', canWithdraw: false };
  it('are cleaned when loaded', () => {
    assert.equal(sanitizeExchanges([conn]).length, 1);
    assert.equal(sanitizeExchanges([{ ...conn, kind: 'nope' }, { ...conn, id: 'bad id!' }, { ...conn, key: 5 }, null, 'x']).length, 0);
    assert.equal(sanitizeExchanges([conn, conn]).length, 1); // same id twice
    assert.equal(sanitizeExchanges(Array.from({ length: 30 }, (_, i) => ({ ...conn, id: `e${i}` }))).length, 10);
    const cleaned = sanitizeExchanges([{ ...conn, balances: [{ symbol: 'btc', amount: 1 }, { symbol: 'BTC', amount: -1 }, { symbol: 'BTC', amount: 2 }], error: 'weird' }])[0];
    assert.deepEqual(cleaned.balances, [{ symbol: 'BTC', amount: 2 }]);
    assert.equal(cleaned.error, '');
  });
  it('become priced holdings for known coins; unknown coins are listed, fiat is ignored', () => {
    const { holdings, unpriced } = manualFromExchanges(sanitizeExchanges([conn]));
    assert.deepEqual(holdings.map((h) => [h.coinId, h.amount, h.place, h.id]), [['bitcoin', 1, 'Main', 'x_e1_BTC'], ['ethereum', 2, 'Main', 'x_e1_ETH']]);
    assert.deepEqual(unpriced.get('e1'), ['WEIRDCOIN']);
  });
  it('the catalog knows the big exchange coins', async () => {
    const { COINS } = await import('../dist/renderer/core/market.js');
    const symbols = new Set(COINS.map((c) => c.symbol));
    for (const s of ['BTC', 'ETH', 'USDT', 'USDC', 'XRP', 'SOL', 'ADA', 'DOGE', 'TRX', 'AVAX', 'LINK', 'DOT', 'LTC', 'SUI', 'APT', 'ATOM', 'FDUSD', 'TON', 'PEPE', 'XLM']) assert.ok(symbols.has(s), s);
  });
});
