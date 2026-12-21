'use strict';
// Self-update for copies that run from the source code. The bundle's SHA-256 is already checked against the signed manifest.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ALLOWED = /^((electron|src|scripts)\/[\w.\-/]+|package\.json|package-lock\.json|tsconfig\.renderer\.json)$/;

function packSource(root) {
  const files = {};
  const add = (rel) => {
    const full = path.join(root, rel);
    if (!fs.existsSync(full)) return;
    if (fs.statSync(full).isDirectory()) for (const name of fs.readdirSync(full)) add(`${rel}/${name}`);
    else if (ALLOWED.test(rel)) files[rel] = fs.readFileSync(full).toString('base64');
  };
  ['electron', 'src', 'scripts', 'package.json', 'package-lock.json', 'tsconfig.renderer.json'].forEach(add);
  return zlib.gzipSync(JSON.stringify({ files }));
}

/** Writes the new files, then runs `rebuild`. If anything fails, the old files come back. */
function applySource(bundle, root, rebuild) {
  const { files } = JSON.parse(zlib.gunzipSync(fs.readFileSync(bundle), { maxOutputLength: 100 * 1024 * 1024 }).toString('utf8'));
  const names = Object.keys(files);
  if (!names.includes('package.json') || names.some((n) => !ALLOWED.test(n) || n.split('/').includes('..'))) throw new Error('Bad bundle');
  const old = new Map(names.map((n) => [n, fs.existsSync(path.join(root, n)) ? fs.readFileSync(path.join(root, n)) : null]));
  try {
    for (const n of names) {
      fs.mkdirSync(path.dirname(path.join(root, n)), { recursive: true });
      fs.writeFileSync(path.join(root, n), Buffer.from(files[n], 'base64'));
    }
    rebuild();
  } catch (error) {
    for (const [n, data] of old) {
      if (data === null) fs.rmSync(path.join(root, n), { force: true });
      else fs.writeFileSync(path.join(root, n), data);
    }
    try { rebuild(); } catch { /* the old build is tried once more; nothing else to do */ }
    throw error;
  }
}
module.exports = { packSource, applySource };
