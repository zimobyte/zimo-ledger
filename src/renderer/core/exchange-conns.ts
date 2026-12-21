// Saved exchange connections and how their balances become holdings in the portfolio.

import { EXCHANGES, type Balance, type ExchangeKind } from './exchanges.js';
import { COINS } from './market.js';
import type { ManualHolding } from './manual.js';

export type SyncError = '' | 'bad-credentials' | 'network' | 'time' | 'rejected';

export interface ExchangeConn {
  id: string;
  kind: ExchangeKind;
  label: string;
  key: string;
  secret: string;
  pass: string;
  /** What the exchange reported at the last successful sync (shown again when a later sync fails). */
  balances: Balance[];
  syncedAt: number;
  error: SyncError;
  /** The key was found to be able to withdraw: it should be replaced by a read-only one. */
  canWithdraw: boolean;
}

export const MAX_EXCHANGES = 10;
const MAX_BALANCES = 500;
const ERRORS: SyncError[] = ['', 'bad-credentials', 'network', 'time', 'rejected'];

const FIAT = new Set(['USD', 'EUR', 'GBP', 'TRY', 'CAD', 'AUD', 'JPY', 'CHF', 'AED', 'BRL', 'INR', 'RUB', 'UAH', 'PLN', 'NGN', 'ARS', 'KRW', 'CNY', 'MXN', 'SEK', 'NOK', 'DKK', 'CZK', 'ZAR', 'SGD', 'HKD', 'NZD', 'IDR', 'VND', 'THB', 'PHP', 'SAR', 'EGP']);
const bySymbol = new Map(COINS.map((c) => [c.symbol, c]));

export function sanitizeExchanges(raw: unknown): ExchangeConn[] {
  if (!Array.isArray(raw)) return [];
  const out: ExchangeConn[] = [];
  const seen = new Set<string>();
  for (const x of raw) {
    if (out.length >= MAX_EXCHANGES || !x || typeof x !== 'object') continue;
    const r = x as Record<string, unknown>;
    if (typeof r.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(r.id) || seen.has(r.id)) continue;
    if (!EXCHANGES.some((e) => e.kind === r.kind)) continue;
    if (typeof r.key !== 'string' || typeof r.secret !== 'string' || r.key.length > 400 || r.secret.length > 5000) continue;
    seen.add(r.id);
    const balances: Balance[] = [];
    if (Array.isArray(r.balances)) {
      for (const b of r.balances.slice(0, MAX_BALANCES)) {
        const bb = b as Record<string, unknown>;
        if (bb && typeof bb.symbol === 'string' && /^[A-Z0-9._-]{1,20}$/.test(bb.symbol) && typeof bb.amount === 'number' && Number.isFinite(bb.amount) && bb.amount > 0) balances.push({ symbol: bb.symbol, amount: bb.amount });
      }
    }
    out.push({
      id: r.id,
      kind: r.kind as ExchangeKind,
      label: typeof r.label === 'string' ? r.label.trim().slice(0, 40) : '',
      key: r.key,
      secret: r.secret,
      pass: typeof r.pass === 'string' ? r.pass.slice(0, 100) : '',
      balances,
      syncedAt: typeof r.syncedAt === 'number' && Number.isFinite(r.syncedAt) ? r.syncedAt : 0,
      error: ERRORS.includes(r.error as SyncError) ? (r.error as SyncError) : '',
      canWithdraw: r.canWithdraw === true,
    });
  }
  return out;
}

export function exchangeName(c: ExchangeConn): string {
  return EXCHANGES.find((e) => e.kind === c.kind)?.name ?? c.kind;
}

/** The balances as holdings the portfolio already knows how to price. Coins the catalog does not know are listed, not guessed. */
export function manualFromExchanges(conns: ExchangeConn[]): { holdings: ManualHolding[]; unpriced: Map<string, string[]> } {
  const holdings: ManualHolding[] = [];
  const unpriced = new Map<string, string[]>();
  for (const c of conns) {
    const missing: string[] = [];
    for (const b of c.balances) {
      const coin = bySymbol.get(b.symbol);
      if (coin) holdings.push({ id: `x_${c.id}_${b.symbol}`, coinId: coin.id, amount: b.amount, place: c.label || exchangeName(c), addedAt: c.syncedAt });
      else if (!FIAT.has(b.symbol)) missing.push(b.symbol);
    }
    unpriced.set(c.id, missing);
  }
  return { holdings, unpriced };
}
