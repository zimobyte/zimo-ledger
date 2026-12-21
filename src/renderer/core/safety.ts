// Scam checks. Data: GoPlus Security. "Not listed" never means "safe".
import { fetchJson } from './http.js';

const API = 'https://api.gopluslabs.io/api/v1';
export const SAFETY_CHAINS: [number, string][] = [[1, 'Ethereum'], [56, 'BNB Chain'], [8453, 'Base'], [42161, 'Arbitrum'], [137, 'Polygon']];
const ADDRESS_FLAGS = ['phishing_activities', 'stealing_attack', 'honeypot_related_address', 'blackmail_activities', 'cybercrime', 'money_laundering', 'financial_crime', 'sanctioned', 'blacklist_doubt'];

/** The saved address that `input` imitates: same first 3 and last 4 characters, different middle. */
export function findLookalike<T extends { address: string }>(input: string, known: readonly T[]): T | null {
  const v = input.trim().toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(v) || known.some((k) => k.address.toLowerCase() === v)) return null;
  return known.find((k) => {
    const o = k.address.toLowerCase();
    return o.length === 42 && o.startsWith(v.slice(0, 5)) && o.endsWith(v.slice(-4));
  }) ?? null;
}

export type Verdict = 'danger' | 'caution' | 'clean' | 'unknown';
export interface SafetyResult { verdict: Verdict; reasons: string[]; liquidity?: number }

export function readToken(d: Record<string, unknown> | undefined): SafetyResult {
  if (!d || d['is_open_source'] === undefined) return { verdict: 'unknown', reasons: [] };
  const on = (k: string): boolean => d[k] === '1';
  const bad = ['is_honeypot', 'cannot_sell_all', 'owner_change_balance'].filter(on);
  const warn = ['is_mintable', 'hidden_owner', 'transfer_pausable', 'is_blacklisted'].filter(on);
  if (d['is_open_source'] === '0') warn.push('closed_source');
  for (const k of ['buy_tax', 'sell_tax']) {
    const tax = Number(d[k]);
    if (tax >= 0.5) bad.push(k);
    else if (tax >= 0.1) warn.push(k);
  }
  const pools = Array.isArray(d['dex']) ? (d['dex'] as { liquidity?: string }[]) : [];
  return { liquidity: pools.reduce((sum, p) => sum + (Number(p.liquidity) || 0), 0), verdict: bad.length ? 'danger' : warn.length ? 'caution' : 'clean', reasons: [...bad, ...warn] };
}

export function readAddress(d: Record<string, unknown> | undefined): SafetyResult {
  if (!d || Object.keys(d).length === 0) return { verdict: 'unknown', reasons: [] };
  const reasons = ADDRESS_FLAGS.filter((k) => d[k] === '1');
  return { verdict: reasons.length ? 'danger' : 'clean', reasons };
}

interface Pair { liquidity?: { usd?: number }; pairCreatedAt?: number }
const SLUG: Record<number, string> = { 1: 'ethereum', 56: 'bsc', 8453: 'base', 42161: 'arbitrum', 137: 'polygon' };

/** Adds what trading pools say: no pool, thin liquidity, or a pool younger than a week. */
export function readPools(r: SafetyResult, pairs: Pair[] | undefined, now = Date.now()): SafetyResult {
  if (!pairs || r.verdict === 'unknown') return r;
  const reasons = [...r.reasons];
  const liquidity = pairs.reduce((sum, p) => sum + (p.liquidity?.usd ?? 0), 0);
  const oldest = Math.min(...pairs.map((p) => p.pairCreatedAt ?? now));
  if (!pairs.length) reasons.push('no_trading_pool');
  else {
    if (liquidity < 10_000) reasons.push('low_liquidity');
    if (now - oldest < 7 * 86_400_000) reasons.push('new_pool');
  }
  const added = reasons.length > r.reasons.length;
  return { verdict: r.verdict === 'clean' && added ? 'caution' : r.verdict, reasons, liquidity: pairs.length ? liquidity : r.liquidity };
}

interface Reply { code?: number; result?: Record<string, unknown> }

export async function checkSafety(kind: 'token' | 'address', chain: number, address: string): Promise<SafetyResult> {
  const a = address.trim().toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(a)) throw new Error('invalid');
  const url = kind === 'token' ? `${API}/token_security/${chain}?contract_addresses=${a}` : `${API}/address_security/${a}?chain_id=${chain}`;
  const reply = await fetchJson<Reply>(url);
  if (reply.code !== 1) throw new Error('failed');
  if (kind !== 'token') return readAddress(reply.result);
  const base = readToken(reply.result?.[a] as Record<string, unknown> | undefined);
  const slug = SLUG[chain];
  const pairs = slug ? await fetchJson<Pair[]>(`https://api.dexscreener.com/tokens/v1/${slug}/${a}`).catch(() => undefined) : undefined;
  return readPools(base, Array.isArray(pairs) ? pairs : undefined);
}

/** What got worse since the last look at a watched token. */
export function worsened(before: SafetyResult, now: SafetyResult): string[] {
  if (now.verdict === 'unknown') return [];
  const out = now.reasons.filter((r) => !before.reasons.includes(r)).map((r) => r.replace(/_/g, ' '));
  if (before.liquidity && (now.liquidity ?? 0) < before.liquidity * 0.7) out.push('liquidity fell');
  return out;
}
