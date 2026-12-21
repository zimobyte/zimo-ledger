// Sets where Pro is sold (once the product exists on Polar) and, when you are ready, turns the free limits on.
//   npm run pro:config -- --org <organization id> --benefit <license benefit id> --buy https://buy.polar.sh/...
//   npm run pro:config -- --limits on      (limits: 5 wallets, 5 price alerts, 3 goals; existing items are never touched)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const get = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (m) => {
  console.error(`Error: ${m}`);
  process.exit(1);
};

const org = get('org');
const benefit = get('benefit');
const buy = get('buy');
const limits = get('limits');
if (!org && !benefit && !buy && !limits) fail('Nothing to do. Use --org, --benefit, --buy and/or --limits on|off. See the comment at the top of this file.');

if (org || benefit || buy) {
  if (!org || !uuid.test(org)) fail('--org must be the organization id (looks like 1a2b3c4d-....).');
  if (benefit && !uuid.test(benefit)) fail('--benefit must be the license-key benefit id (looks like 1a2b3c4d-....).');
  if (!buy || !/^https:\/\/(buy\.polar\.sh|polar\.sh|[a-z0-9-]+\.polar\.sh)\//.test(buy)) fail('--buy must be your Polar checkout link (https://buy.polar.sh/...).');
  const file = path.join(root, 'src', 'renderer', 'core', 'license-config.ts');
  const text = `// Where Pro is sold. Filled in by \`npm run pro:config\` once the product exists on Polar; empty until then.
// The organization id and the benefit id are public identifiers (they are meant to sit inside desktop apps), not secrets.

export const LICENSE_CONFIG: { organizationId: string; benefitId: string; buyUrl: string } = {
  organizationId: '${org}',
  benefitId: '${benefit ?? ''}',
  buyUrl: '${buy}',
};
`;
  fs.writeFileSync(file, text);
  console.log('Pro shop saved in src/renderer/core/license-config.ts. The Pro menu item now shows in the app.');
}

if (limits) {
  if (limits !== 'on' && limits !== 'off') fail('--limits must be on or off.');
  const file = path.join(root, 'src', 'renderer', 'core', 'limits.ts');
  const s = fs.readFileSync(file, 'utf8');
  const next = s.replace(/export const LIMITS_ENABLED = (true|false);/, `export const LIMITS_ENABLED = ${limits === 'on'};`);
  if (next === s && !s.includes(`LIMITS_ENABLED = ${limits === 'on'}`)) fail('Could not find LIMITS_ENABLED in limits.ts.');
  fs.writeFileSync(file, next);
  console.log(`Free limits are now ${limits}.`);
}
