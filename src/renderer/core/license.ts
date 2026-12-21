// ZimoLedger Pro licenses. A license key is bought once (Polar sells it and e-mails the key) and checked with Polar's public
// "validate license key" endpoint, which needs no account and no secret. The answer is remembered on this computer, so Pro keeps
// working offline. The key is looked at again every two weeks when the computer is online; if Polar says it was refunded or
// switched off, Pro stops. Nothing else is sent: no wallets, no amounts.

import { HttpError, fetchJson } from './http.js';
import { LICENSE_CONFIG } from './license-config.js';

export const VALIDATE_URL = 'https://api.polar.sh/v1/customer-portal/license-keys/validate';
export const REVALIDATE_EVERY_MS = 14 * 24 * 3600_000;

export interface License {
  key: string;
  /** When Polar last confirmed the key (ms since epoch). */
  validatedAt: number;
}

export type LicenseCheck = { ok: true } | { ok: false; reason: 'not-configured' | 'invalid' | 'network' };

/** A key as typed or pasted by a person: trimmed, one token, plausible characters and length. */
export function normalizeKey(text: string): string | null {
  const key = String(text ?? '').trim();
  return /^[A-Za-z0-9][A-Za-z0-9_-]{7,119}$/.test(key) ? key : null;
}

export function sanitizeLicense(raw: unknown): License | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const key = typeof r.key === 'string' ? normalizeKey(r.key) : null;
  if (!key) return null;
  const at = typeof r.validatedAt === 'number' && Number.isFinite(r.validatedAt) && r.validatedAt > 0 ? r.validatedAt : 0;
  return { key, validatedAt: at };
}

export function licenseDue(license: License | null, now = Date.now()): boolean {
  return !!license && now - license.validatedAt >= REVALIDATE_EVERY_MS;
}

/** What Polar answered, in plain terms. A key counts only when it is granted and not past its end date. */
export function interpretValidation(body: unknown, now = Date.now()): boolean {
  if (!body || typeof body !== 'object') return false;
  const b = body as Record<string, unknown>;
  if (b.status !== 'granted') return false;
  if (typeof b.expires_at === 'string' && Date.parse(b.expires_at) <= now) return false;
  return true;
}

export async function checkLicenseKey(key: string, config = LICENSE_CONFIG): Promise<LicenseCheck> {
  if (!config.organizationId) return { ok: false, reason: 'not-configured' };
  try {
    const body = await fetchJson<unknown>(
      VALIDATE_URL,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ key, organization_id: config.organizationId, ...(config.benefitId ? { benefit_id: config.benefitId } : {}) }),
      },
      15000,
    );
    return interpretValidation(body) ? { ok: true } : { ok: false, reason: 'invalid' };
  } catch (e) {
    // "not found" and "invalid input" mean this key does not exist; anything else (no internet, server trouble) says nothing about the key
    if (e instanceof HttpError && (e.status === 404 || e.status === 422)) return { ok: false, reason: 'invalid' };
    return { ok: false, reason: 'network' };
  }
}
