// Runs every test: the public ones, and the Pro ones when the Pro modules are present (test/pro/).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).sort().map((f) => path.join(dir, f)) : []);
const files = [...list(path.join(root, 'test')), ...list(path.join(root, 'test', 'pro'))];
if (fs.existsSync(path.join(root, 'test', 'pro'))) console.log('Pro modules found: running their tests too.');
const run = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit', cwd: root });
process.exit(run.status ?? 1);
