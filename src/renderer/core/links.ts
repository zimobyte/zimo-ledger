// Offline checks for fake links and pasted secrets.
export function looksLikeSecret(raw: string): boolean {
  const s = raw.trim();
  const words = s.split(/\s+/);
  return /^(0x)?[0-9a-fA-F]{64}$/.test(s) || ([12, 15, 18, 21, 24].includes(words.length) && words.every((w) => /^[a-z]{3,8}$/.test(w)));
}

// ---------- links ----------
const BRANDS = [
  'uniswap.org', 'metamask.io', 'opensea.io', 'binance.com', 'pancakeswap.finance', 'coinbase.com',
  'trustwallet.com', 'phantom.app', 'ledger.com', 'trezor.io', 'etherscan.io', 'revoke.cash',
  '1inch.io', 'aave.com', 'lido.fi', 'curve.fi', 'blur.io', 'rabby.io', 'walletconnect.com',
  'okx.com', 'bybit.com', 'kraken.com', 'solscan.io', 'jup.ag', 'raydium.io', 'tether.to',
  'circle.com', 'bscscan.com', 'dexscreener.com', 'coingecko.com', 'coinmarketcap.com',
];
const SCAM_WORDS = ['airdrop', 'claim', 'giveaway', 'free-mint', 'freemint', 'verify-wallet', 'wallet-connect', 'walletconnect-', 'validate', 'recover', 'rectify', 'dapp-sync', 'bonus', 'double'];
const SECOND_LEVELS = new Set(['co', 'com', 'org', 'net', 'gov', 'ac']);

function editDistance(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i): number[] => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0]![j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[m]![n]!;
}

function registeredDomain(host: string): string {
  const parts = host.split('.');
  if (parts.length <= 2) return host;
  const tld = parts[parts.length - 1];
  const sld = parts[parts.length - 2];
  if (tld.length === 2 && SECOND_LEVELS.has(sld) && parts.length >= 3) return parts.slice(-3).join('.');
  return parts.slice(-2).join('.');
}

/** Offline heuristics for a link. Returns findings: [{code, sev, p}] */
export function urlFindings(input: string): { code: string; sev: string }[] {
  const out: { code: string; sev: string; p?: unknown }[] = [];
  let url;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(input) ? input : `https://${input}`); } catch { return out; }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');

  if (url.protocol === 'http:') out.push({ code: 'url_http', sev: 'warn' });
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) out.push({ code: 'url_ip', sev: 'danger' });
  if (host.includes('xn--') || /[^\x00-\x7f]/.test(input.split('/')[2] || '')) out.push({ code: 'url_homoglyph', sev: 'danger' });
  if (input.replace(/^[a-z]+:\/\//i, '').split('/')[0]!.includes('@')) out.push({ code: 'url_at', sev: 'danger' });
  if (host.split('.').length > 4) out.push({ code: 'url_deep', sev: 'warn' });

  const reg = registeredDomain(host);
  const regLabel = reg.split('.')[0]!;
  let matched = false;
  for (const brand of BRANDS) {
    if (reg === brand) { matched = true; break; }
  }
  if (!matched) {
    for (const brand of BRANDS) {
      const label = brand.split('.')[0]!;
      if (label.length < 5) continue;
      const close = editDistance(regLabel, label) <= (label.length >= 8 ? 2 : 1) && regLabel !== label;
      const sameName = regLabel === label;
      const stuffed = !sameName && host.includes(label) && regLabel.length > label.length;
      if (close || sameName || stuffed) {
        out.push({ code: 'url_impersonation', sev: 'danger', p: { brand } });
        break;
      }
    }
  }
  const lower = url.pathname.toLowerCase() + host;
  const hit = SCAM_WORDS.find((w) => lower.includes(w));
  if (hit) out.push({ code: 'url_scam_word', sev: 'warn', p: { word: hit } });
  return out;
}

