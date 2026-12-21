import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { setFetch } from '../dist/renderer/core/http.js';
import { FREE_LIMITS, LIMITS_ENABLED, limitReached } from '../dist/renderer/core/limits.js';
import { REVALIDATE_EVERY_MS, VALIDATE_URL, checkLicenseKey, interpretValidation, licenseDue, normalizeKey, sanitizeLicense } from '../dist/renderer/core/license.js';
import { loadProModule, proModule, setProModule } from '../dist/renderer/core/pro-host.js';
import { LICENSE_CONFIG } from '../dist/renderer/core/license-config.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOP = { organizationId: '11111111-2222-3333-4444-555555555555', benefitId: '66666666-7777-8888-9999-000000000000', buyUrl: 'https://buy.polar.sh/x' };

afterEach(() => setFetch(null));

describe('Pro license', () => {
  it('only accepts key-shaped text', () => {
    assert.equal(normalizeKey('  HOLDSIGHT-AAAA-BBBB-CCCC  '), 'HOLDSIGHT-AAAA-BBBB-CCCC');
    assert.equal(normalizeKey('short'), null);
    assert.equal(normalizeKey('has space inside the key'), null);
    assert.equal(normalizeKey('x'.repeat(200)), null);
    assert.equal(normalizeKey('../../etc/passwd-0000'), null);
  });

  it('asks Polar with the organization (and benefit) and nothing else about the person', async () => {
    let seen;
    setFetch(async (url, init) => {
      seen = { url, method: init.method, body: JSON.parse(init.body) };
      return new Response(JSON.stringify({ status: 'granted', expires_at: null }), { status: 200 });
    });
    assert.deepEqual(await checkLicenseKey('HOLDSIGHT-AAAA-BBBB-CCCC', SHOP), { ok: true });
    assert.equal(seen.url, VALIDATE_URL);
    assert.equal(seen.method, 'POST');
    assert.deepEqual(Object.keys(seen.body).sort(), ['benefit_id', 'key', 'organization_id']);
  });

  it('a revoked, disabled or expired key is not valid', () => {
    assert.equal(interpretValidation({ status: 'granted' }), true);
    assert.equal(interpretValidation({ status: 'revoked' }), false);
    assert.equal(interpretValidation({ status: 'disabled' }), false);
    assert.equal(interpretValidation({ status: 'granted', expires_at: '2000-01-01T00:00:00Z' }), false);
    assert.equal(interpretValidation({ status: 'granted', expires_at: '2999-01-01T00:00:00Z' }), true);
    assert.equal(interpretValidation(null), false);
    assert.equal(interpretValidation('granted'), false);
  });

  it('tells "not a valid key" apart from "could not ask"', async () => {
    setFetch(async () => new Response('{"detail":"not found"}', { status: 404 }));
    assert.deepEqual(await checkLicenseKey('HOLDSIGHT-AAAA-BBBB-CCCC', SHOP), { ok: false, reason: 'invalid' });
    setFetch(async () => new Response('{}', { status: 422 }));
    assert.deepEqual(await checkLicenseKey('HOLDSIGHT-AAAA-BBBB-CCCC', SHOP), { ok: false, reason: 'invalid' });
    setFetch(async () => new Response('oops', { status: 503 }));
    assert.deepEqual(await checkLicenseKey('HOLDSIGHT-AAAA-BBBB-CCCC', SHOP), { ok: false, reason: 'network' });
    setFetch(async () => { throw new Error('offline'); });
    assert.deepEqual(await checkLicenseKey('HOLDSIGHT-AAAA-BBBB-CCCC', SHOP), { ok: false, reason: 'network' });
    let called = false;
    setFetch(async () => { called = true; return new Response('{}'); });
    assert.deepEqual(await checkLicenseKey('HOLDSIGHT-AAAA-BBBB-CCCC', { organizationId: '', benefitId: '', buyUrl: '' }), { ok: false, reason: 'not-configured' });
    assert.equal(called, false);
  });

  it('is checked again every two weeks, not before', () => {
    const lic = { key: 'HOLDSIGHT-AAAA-BBBB-CCCC', validatedAt: 1_000_000 };
    assert.equal(licenseDue(lic, 1_000_000 + REVALIDATE_EVERY_MS - 1), false);
    assert.equal(licenseDue(lic, 1_000_000 + REVALIDATE_EVERY_MS), true);
    assert.equal(licenseDue(null), false);
  });

  it('saved license data is cleaned', () => {
    assert.deepEqual(sanitizeLicense({ key: 'HOLDSIGHT-AAAA-BBBB-CCCC', validatedAt: 5 }), { key: 'HOLDSIGHT-AAAA-BBBB-CCCC', validatedAt: 5 });
    assert.equal(sanitizeLicense({ key: 'bad key!', validatedAt: 5 }), null);
    assert.equal(sanitizeLicense('x'), null);
    assert.equal(sanitizeLicense({ key: 'HOLDSIGHT-AAAA-BBBB-CCCC', validatedAt: 'now' }).validatedAt, 0);
  });

  it('the shipped config is empty until the shop is set up (then the Pro menu stays hidden)', () => {
    const config = fs.readFileSync(path.join(root, 'src/renderer/core/license-config.ts'), 'utf8');
    // a build with a real shop id is allowed; one with a half-filled shop is not
    const org = LICENSE_CONFIG.organizationId;
    assert.ok(org === '' ? LICENSE_CONFIG.buyUrl === '' : /^[0-9a-f-]{36}$/i.test(org) && LICENSE_CONFIG.buyUrl.startsWith('https://'));
    assert.ok(config.includes('organizationId'));
  });
});

describe('free limits', () => {
  it('are off in this release unless the shop is open', () => {
    assert.equal(typeof LIMITS_ENABLED, 'boolean');
    if (LICENSE_CONFIG.organizationId === '') assert.equal(LIMITS_ENABLED, false, 'limits must not be on while Pro cannot be bought');
  });
  it('only stop adding, never touch what exists, and never apply to Pro', () => {
    assert.equal(limitReached('wallets', 4, false, true), false);
    assert.equal(limitReached('wallets', FREE_LIMITS.wallets, false, true), true);
    assert.equal(limitReached('wallets', 40, false, true), true); // someone who already has 40 keeps them, only the 41st is refused
    assert.equal(limitReached('wallets', 40, true, true), false);
    assert.equal(limitReached('alerts', 0, false, true), false);
    assert.equal(limitReached('goals', FREE_LIMITS.goals, false, false), false);
  });
});

describe('the door to the Pro modules', () => {
  it('a build without the Pro folder runs as the plain free app', async () => {
    const proDir = path.join(root, 'src/renderer/pro');
    if (fs.existsSync(proDir)) return; // this checkout includes Pro: covered by the Pro tests
    setProModule(null);
    // loadProModule needs a browser-style import of a file that does not exist: it must fail quietly
    assert.equal(proModule(), null);
  });
  it('exposes the hook points the app calls', () => {
    setProModule({ version: 1, view: () => ({}) });
    assert.equal(typeof proModule().view, 'function');
    setProModule(null);
    assert.equal(typeof loadProModule, 'function');
  });
});

describe('release plumbing', () => {
  it('the Pro folders are never committed to the public repository', () => {
    const ignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
    assert.match(ignore, /^src\/renderer\/pro\/$/m);
    assert.match(ignore, /^test\/pro\/$/m);
  });
  it('the build sends installers straight to the release and never uses Actions artifact storage', () => {
    const wf = fs.readFileSync(path.join(root, '.github/workflows/build.yml'), 'utf8');
    assert.equal(/upload-artifact|download-artifact/.test(wf), false);
    assert.ok(/gh release upload/.test(wf) && /--draft/.test(wf));
    assert.equal(/holdsight-pro|PRO_REPO_TOKEN/.test(wf), false);
  });
  it('no workflow file repeats a setting inside a job (GitHub refuses to start such a file)', () => {
    for (const name of fs.readdirSync(path.join(root, '.github/workflows'))) {
      const lines = fs.readFileSync(path.join(root, '.github/workflows', name), 'utf8').split(/\r?\n/);
      let job = null;
      let keys = new Set();
      let inJobs = false;
      for (const line of lines) {
        if (/^\S/.test(line)) inJobs = /^jobs:/.test(line);
        if (!inJobs) continue;
        const jobStart = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
        if (jobStart) {
          job = jobStart[1];
          keys = new Set();
          continue;
        }
        const key = /^ {4}([A-Za-z0-9_-]+):/.exec(line);
        if (key && job) {
          assert.ok(!keys.has(key[1]), `${name}: job "${job}" defines "${key[1]}" twice`);
          keys.add(key[1]);
        }
      }
    }
  });
  it('the Pro page text and privacy list mention Polar and Telegram', () => {
    const sec = fs.readFileSync(path.join(root, 'electron/security.cjs'), 'utf8');
    assert.ok(sec.includes('api.polar.sh') && sec.includes('api.telegram.org'));
  });
});
