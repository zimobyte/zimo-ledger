// Read-only exchange connections: balances only, through the exchange's own API with a key that can look but never trade or withdraw.
// The key stays on this computer (saved with the rest of the app's data) and is only ever sent to that exchange's own server
// (the network layer refuses to send it anywhere else). No ZimoLedger server is involved.

import { HttpError, fetchJson } from './http.js';

export type ExchangeKind = 'binance' | 'coinbase' | 'kraken' | 'bybit' | 'okx' | 'kucoin' | 'btcturk';

export interface ExchangeDef {
  kind: ExchangeKind;
  name: string;
  host: string;
  /** Needs a passphrase next to the key and secret. */
  pass: boolean;
}

export const EXCHANGES: ExchangeDef[] = [
  { kind: 'binance', name: 'Binance', host: 'api.binance.com', pass: false },
  { kind: 'coinbase', name: 'Coinbase', host: 'api.coinbase.com', pass: false },
  { kind: 'kraken', name: 'Kraken', host: 'api.kraken.com', pass: false },
  { kind: 'bybit', name: 'Bybit', host: 'api.bybit.com', pass: false },
  { kind: 'okx', name: 'OKX', host: 'www.okx.com', pass: true },
  { kind: 'kucoin', name: 'KuCoin', host: 'api.kucoin.com', pass: true },
  { kind: 'btcturk', name: 'BtcTurk', host: 'api.btcturk.com', pass: false },
];

export const exchangeDef = (kind: string): ExchangeDef | undefined => EXCHANGES.find((e) => e.kind === kind);

export interface Credentials {
  key: string;
  secret: string;
  pass?: string;
}

export interface Balance {
  symbol: string;
  amount: number;
}

export type SyncResult =
  | { ok: true; balances: Balance[]; canWithdraw: boolean }
  | { ok: false; reason: 'bad-credentials' | 'network' | 'time' | 'rejected' };

// ---------- small crypto helpers (Web Crypto: the same code runs in the app and in tests) ----------

const enc = new TextEncoder();

export function toHex(buf: ArrayBuffer | Uint8Array): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function toBase64(buf: ArrayBuffer | Uint8Array): string {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s);
}

export function fromBase64(text: string): Uint8Array {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

const b64url = (buf: ArrayBuffer | Uint8Array): string => toBase64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function hmac(hash: 'SHA-256' | 'SHA-512', key: Uint8Array | string, data: Uint8Array | string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey('raw', (typeof key === 'string' ? enc.encode(key) : key) as BufferSource, { name: 'HMAC', hash }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, (typeof data === 'string' ? enc.encode(data) : data) as BufferSource);
}

async function sha256(data: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(data)));
}

// ---------- names ----------

const KRAKEN_NAMES: Record<string, string> = { XBT: 'BTC', XXBT: 'BTC', XETH: 'ETH', ETH2: 'ETH', XXRP: 'XRP', XLTC: 'LTC', XXDG: 'DOGE', XDG: 'DOGE', XXLM: 'XLM', XETC: 'ETC', XZEC: 'ZEC', XXMR: 'XMR', ZUSD: 'USD', ZEUR: 'EUR', ZGBP: 'GBP', ZCAD: 'CAD', ZJPY: 'JPY', ZAUD: 'AUD' };

/** Kraken adds suffixes to coins that are staked or earning (DOT.S, ETH2.S, XBT.M ...) and its own old names. */
export function krakenSymbol(raw: string): string {
  const base = raw.replace(/\.(S|M|P|F|B)$/, '');
  return KRAKEN_NAMES[base] ?? base;
}

/** Binance shows coins in Simple Earn flexible savings as LDBTC, LDUSDT ... */
export function binanceSymbol(raw: string): string {
  return /^LD[A-Z0-9]{2,}$/.test(raw) && raw !== 'LDO' ? raw.slice(2) : raw;
}

function addBalance(map: Map<string, number>, symbol: string, amount: number): void {
  const s = symbol.trim().toUpperCase();
  if (!/^[A-Z0-9._-]{1,20}$/.test(s) || !Number.isFinite(amount) || amount <= 0) return;
  map.set(s, (map.get(s) ?? 0) + amount);
}

const toList = (map: Map<string, number>): Balance[] => [...map.entries()].map(([symbol, amount]) => ({ symbol, amount })).sort((a, b) => a.symbol.localeCompare(b.symbol));
const n = (x: unknown): number => (typeof x === 'string' || typeof x === 'number' ? Number(x) : NaN);

// ---------- requests (each returns the exchange's answer; signing is pure and tested) ----------

export async function signBinance(secret: string, query: string): Promise<string> {
  return toHex(await hmac('SHA-256', secret, query));
}

async function binanceCall<T>(c: Credentials, path: string, extra: string, now: number): Promise<T> {
  const query = `${extra}${extra ? '&' : ''}recvWindow=10000&timestamp=${now}`;
  const sig = await signBinance(c.secret, query);
  return fetchJson<T>(`https://api.binance.com${path}?${query}&signature=${sig}`, { headers: { 'X-MBX-APIKEY': c.key, accept: 'application/json' } });
}

async function binance(c: Credentials, now: number): Promise<{ balances: Balance[]; canWithdraw: boolean }> {
  const acc = await binanceCall<{ balances?: { asset: string; free: string; locked: string }[] }>(c, '/api/v3/account', '', now);
  const map = new Map<string, number>();
  for (const b of acc.balances ?? []) addBalance(map, binanceSymbol(b.asset), n(b.free) + n(b.locked));
  let canWithdraw = false;
  try {
    const r = await binanceCall<{ enableWithdrawals?: boolean }>(c, '/sapi/v1/account/apiRestrictions', '', now);
    canWithdraw = r.enableWithdrawals === true;
  } catch {
    /* the permission check is a bonus; the balances above already worked */
  }
  return { balances: toList(map), canWithdraw };
}

export async function signKraken(secretBase64: string, path: string, nonce: string, body: string): Promise<string> {
  const digest = await sha256(nonce + body);
  const message = new Uint8Array(path.length + digest.length);
  message.set(enc.encode(path));
  message.set(digest, path.length);
  return toBase64(await hmac('SHA-512', fromBase64(secretBase64), message));
}

async function kraken(c: Credentials, now: number): Promise<{ balances: Balance[]; canWithdraw: boolean }> {
  const path = '/0/private/Balance';
  const nonce = String(now * 1000);
  const body = `nonce=${nonce}`;
  const res = await fetchJson<{ error?: string[]; result?: Record<string, string> }>('https://api.kraken.com' + path, {
    method: 'POST',
    headers: { 'API-Key': c.key, 'API-Sign': await signKraken(c.secret, path, nonce, body), 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (res.error && res.error.length > 0) throw new ExchangeError(res.error.join(' ').includes('Invalid') || res.error.join(' ').includes('Permission') ? 'bad-credentials' : 'rejected');
  const map = new Map<string, number>();
  for (const [k, v] of Object.entries(res.result ?? {})) addBalance(map, krakenSymbol(k), n(v));
  return { balances: toList(map), canWithdraw: false };
}

export async function signBybit(secret: string, timestamp: string, key: string, recvWindow: string, query: string): Promise<string> {
  return toHex(await hmac('SHA-256', secret, timestamp + key + recvWindow + query));
}

async function bybit(c: Credentials, now: number): Promise<{ balances: Balance[]; canWithdraw: boolean }> {
  const map = new Map<string, number>();
  let answered = false;
  for (const type of ['UNIFIED', 'FUND']) {
    const query = `accountType=${type}`;
    const ts = String(now);
    const res = await fetchJson<{ retCode?: number; result?: { list?: { coin?: { coin: string; walletBalance: string }[] }[] } }>(`https://api.bybit.com/v5/account/wallet-balance?${query}`, {
      headers: { 'X-BAPI-API-KEY': c.key, 'X-BAPI-TIMESTAMP': ts, 'X-BAPI-RECV-WINDOW': '10000', 'X-BAPI-SIGN': await signBybit(c.secret, ts, c.key, '10000', query), accept: 'application/json' },
    });
    if (res.retCode === 0) {
      answered = true;
      for (const acc of res.result?.list ?? []) for (const coin of acc.coin ?? []) addBalance(map, coin.coin, n(coin.walletBalance));
    } else if (type === 'UNIFIED' && res.retCode !== 10003 && res.retCode !== 10004 && res.retCode !== 10005) {
      continue; // a classic (non-unified) account answers the FUND query instead
    } else if (res.retCode === 10003 || res.retCode === 10004 || res.retCode === 10005) {
      throw new ExchangeError('bad-credentials');
    }
  }
  if (!answered) throw new ExchangeError('rejected');
  return { balances: toList(map), canWithdraw: false };
}

export async function signOkx(secret: string, timestamp: string, method: string, path: string, body = ''): Promise<string> {
  return toBase64(await hmac('SHA-256', secret, timestamp + method + path + body));
}

async function okx(c: Credentials, now: number): Promise<{ balances: Balance[]; canWithdraw: boolean }> {
  const map = new Map<string, number>();
  const call = async (path: string) => {
    const ts = new Date(now).toISOString();
    return fetchJson<{ code?: string; data?: { details?: { ccy: string; eq: string }[]; ccy?: string; bal?: string }[] }>('https://www.okx.com' + path, {
      headers: { 'OK-ACCESS-KEY': c.key, 'OK-ACCESS-SIGN': await signOkx(c.secret, ts, 'GET', path), 'OK-ACCESS-TIMESTAMP': ts, 'OK-ACCESS-PASSPHRASE': c.pass ?? '', accept: 'application/json' },
    });
  };
  const trading = await call('/api/v5/account/balance');
  if (trading.code !== '0') throw new ExchangeError(trading.code === '50111' || trading.code === '50113' || trading.code === '50105' || trading.code === '50103' ? 'bad-credentials' : trading.code === '50102' ? 'time' : 'rejected');
  for (const acc of trading.data ?? []) for (const d of acc.details ?? []) addBalance(map, d.ccy, n(d.eq));
  try {
    const funding = await call('/api/v5/asset/balances');
    if (funding.code === '0') for (const d of funding.data ?? []) addBalance(map, d.ccy ?? '', n(d.bal));
  } catch {
    /* the funding account is optional */
  }
  return { balances: toList(map), canWithdraw: false };
}

export async function signKucoin(secret: string, timestamp: string, method: string, path: string, body = ''): Promise<string> {
  return toBase64(await hmac('SHA-256', secret, timestamp + method + path + body));
}

async function kucoin(c: Credentials, now: number): Promise<{ balances: Balance[]; canWithdraw: boolean }> {
  const path = '/api/v1/accounts';
  const ts = String(now);
  const res = await fetchJson<{ code?: string; data?: { currency: string; balance: string }[] }>('https://api.kucoin.com' + path, {
    headers: { 'KC-API-KEY': c.key, 'KC-API-SIGN': await signKucoin(c.secret, ts, 'GET', path), 'KC-API-TIMESTAMP': ts, 'KC-API-PASSPHRASE': toBase64(await hmac('SHA-256', c.secret, c.pass ?? '')), 'KC-API-KEY-VERSION': '2', accept: 'application/json' },
  });
  if (res.code !== '200000') throw new ExchangeError(res.code === '400003' || res.code === '400004' || res.code === '400005' ? 'bad-credentials' : res.code === '400002' ? 'time' : 'rejected');
  const map = new Map<string, number>();
  for (const a of res.data ?? []) addBalance(map, a.currency, n(a.balance));
  return { balances: toList(map), canWithdraw: false };
}

export async function signBtcturk(secretBase64: string, key: string, stamp: string): Promise<string> {
  return toBase64(await hmac('SHA-256', fromBase64(secretBase64), key + stamp));
}

async function btcturk(c: Credentials, now: number): Promise<{ balances: Balance[]; canWithdraw: boolean }> {
  const stamp = String(now);
  const res = await fetchJson<{ success?: boolean; data?: { asset: string; balance: string }[] }>('https://api.btcturk.com/api/v1/users/balances', {
    headers: { 'X-PCK': c.key, 'X-Stamp': stamp, 'X-Signature': await signBtcturk(c.secret, c.key, stamp), accept: 'application/json' },
  });
  if (res.success === false) throw new ExchangeError('rejected');
  const map = new Map<string, number>();
  for (const a of res.data ?? []) addBalance(map, a.asset, n(a.balance));
  return { balances: toList(map), canWithdraw: false };
}

// Coinbase (Advanced Trade): a short-lived signed token (JWT, ES256) made from the key name and the private key of a "Cloud API key".

/** The key file of Coinbase is PEM text; the JSON download writes its line breaks as the two characters \n. */
export function normalizePem(text: string): string {
  return text.replace(/\\n/g, '\n').trim();
}

function derLength(len: number): number[] {
  if (len < 128) return [len];
  if (len < 256) return [0x81, len];
  return [0x82, len >> 8, len & 255];
}

/** Web Crypto reads PKCS#8 only; Coinbase gives a SEC1 "EC PRIVATE KEY". Wrap it (same key, different envelope). */
export function pemToPkcs8(pem: string): Uint8Array {
  const clean = normalizePem(pem);
  const isSec1 = clean.includes('BEGIN EC PRIVATE KEY');
  const body = clean.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '');
  const der = fromBase64(body);
  if (!isSec1) return der;
  const algorithm = [0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07];
  const octet = [0x04, ...derLength(der.length), ...der];
  const inner = [0x02, 0x01, 0x00, ...algorithm, ...octet];
  return Uint8Array.from([0x30, ...derLength(inner.length), ...inner]);
}

export async function coinbaseJwt(keyName: string, pem: string, method: string, host: string, path: string, now: number): Promise<string> {
  const header = { alg: 'ES256', kid: keyName, nonce: toHex(crypto.getRandomValues(new Uint8Array(16))), typ: 'JWT' };
  const seconds = Math.floor(now / 1000);
  const payload = { sub: keyName, iss: 'cdp', nbf: seconds, exp: seconds + 120, uri: `${method} ${host}${path}` };
  const signingInput = `${b64url(enc.encode(JSON.stringify(header)))}.${b64url(enc.encode(JSON.stringify(payload)))}`;
  const key = await crypto.subtle.importKey('pkcs8', pemToPkcs8(pem) as BufferSource, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(signingInput));
  return `${signingInput}.${b64url(sig)}`;
}

async function coinbase(c: Credentials, now: number): Promise<{ balances: Balance[]; canWithdraw: boolean }> {
  const map = new Map<string, number>();
  let cursor = '';
  for (let page = 0; page < 10; page++) {
    const path = '/api/v3/brokerage/accounts';
    const jwt = await coinbaseJwt(c.key, c.secret, 'GET', 'api.coinbase.com', path, now);
    const res = await fetchJson<{ accounts?: { currency: string; available_balance?: { value: string }; hold?: { value: string } }[]; has_next?: boolean; cursor?: string }>(`https://api.coinbase.com${path}?limit=250${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, {
      headers: { authorization: `Bearer ${jwt}`, accept: 'application/json' },
    });
    for (const a of res.accounts ?? []) addBalance(map, a.currency, n(a.available_balance?.value) + (n(a.hold?.value) || 0));
    if (!res.has_next || !res.cursor) break;
    cursor = res.cursor;
  }
  return { balances: toList(map), canWithdraw: false };
}

// ---------- the one entry point ----------

class ExchangeError extends Error {
  constructor(public readonly reason: 'bad-credentials' | 'time' | 'rejected') {
    super(reason);
  }
}

const CALLS: Record<ExchangeKind, (c: Credentials, now: number) => Promise<{ balances: Balance[]; canWithdraw: boolean }>> = { binance, coinbase, kraken, bybit, okx, kucoin, btcturk };

/** Check the shape of what a person pasted before anything is sent anywhere. */
export function credentialsLookValid(kind: ExchangeKind, c: Credentials): boolean {
  const def = exchangeDef(kind);
  if (!def) return false;
  const plain = /^[\x21-\x7e]{6,300}$/; // visible characters, no spaces
  if (kind === 'coinbase') return c.key.length >= 10 && c.key.length <= 300 && !/\s/.test(c.key) && /BEGIN (EC )?PRIVATE KEY/.test(normalizePem(c.secret)) && c.secret.length < 5000;
  if (!plain.test(c.key) || !plain.test(c.secret)) return false;
  if ((kind === 'kraken' || kind === 'btcturk') && !/^[A-Za-z0-9+/=]+$/.test(c.secret)) return false;
  return !def.pass || (typeof c.pass === 'string' && c.pass.length > 0 && c.pass.length <= 100);
}

export async function fetchBalances(kind: ExchangeKind, creds: Credentials, now = Date.now()): Promise<SyncResult> {
  if (!credentialsLookValid(kind, creds)) return { ok: false, reason: 'bad-credentials' };
  try {
    const r = await CALLS[kind](creds, now);
    return { ok: true, balances: r.balances, canWithdraw: r.canWithdraw };
  } catch (e) {
    if (e instanceof ExchangeError) return { ok: false, reason: e.reason };
    if (e instanceof HttpError) {
      if (e.status === 401 || e.status === 403) return { ok: false, reason: 'bad-credentials' };
      // Binance answers a wrong key or signature with 400 or 401; a clock that is off also comes back as a plain refusal
      if (e.status === 400) return { ok: false, reason: kind === 'binance' ? 'bad-credentials' : 'rejected' };
      if (e.status === 418 || e.status === 429) return { ok: false, reason: 'network' };
      return { ok: false, reason: 'network' };
    }
    // a key that cannot be turned into a signature (for example a mangled Coinbase private key)
    if (e instanceof DOMException || (e instanceof Error && /key|pkcs|asn|data/i.test(e.message))) return { ok: false, reason: 'bad-credentials' };
    return { ok: false, reason: 'network' };
  }
}
