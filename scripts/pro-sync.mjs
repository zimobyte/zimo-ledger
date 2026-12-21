// Copies the Pro modules from the private repository checkout into this project (used by the release build, and by you when you work on Pro).
//   node scripts/pro-sync.mjs ../holdsight-pro
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = path.resolve(process.argv[2] ?? '');
if (!process.argv[2] || !fs.existsSync(path.join(from, 'src', 'renderer', 'pro', 'index.ts'))) {
  console.error('Usage: node scripts/pro-sync.mjs <folder of the private Pro repository>\nThat folder must contain src/renderer/pro/index.ts.');
  process.exit(1);
}
for (const sub of [['src', 'renderer', 'pro'], ['test', 'pro']]) {
  const src = path.join(from, ...sub);
  const dst = path.join(root, ...sub);
  if (!fs.existsSync(src)) continue;
  fs.rmSync(dst, { recursive: true, force: true });
  fs.cpSync(src, dst, { recursive: true });
  console.log(`Copied ${sub.join('/')} (${fs.readdirSync(dst).length} files)`);
}
