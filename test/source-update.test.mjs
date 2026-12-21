import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import source from '../electron/source-update.cjs';

const make = (text) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
  fs.writeFileSync(path.join(dir, 'package.json'), text);
  return dir;
};
const read = (dir) => fs.readFileSync(path.join(dir, 'package.json'), 'utf8');

test('source copy is updated, and restored when the build fails', () => {
  const next = make('new');
  const bundle = path.join(next, 'b');
  fs.writeFileSync(bundle, source.packSource(next));
  const mine = make('old');
  assert.throws(() => source.applySource(bundle, mine, () => { throw new Error('build'); }));
  assert.equal(read(mine), 'old');
  source.applySource(bundle, mine, () => {});
  assert.equal(read(mine), 'new');
});
test('a bundle cannot write outside the app', () => {
  const dir = make('old');
  const bad = path.join(dir, 'bad');
  fs.writeFileSync(bad, zlib.gzipSync(JSON.stringify({ files: { 'package.json': '', 'src/../../x': '' } })));
  assert.throws(() => source.applySource(bad, dir, () => {}), /Bad bundle/);
});
