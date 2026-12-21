import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { en } from '../dist/renderer/ui/i18n.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

describe('1.4.1: back to top button', () => {
  it('has an English label (the locale test then demands all 18 translations)', () => {
    assert.equal(en['top.backToTop'], 'Back to top');
  });

  it('has an arrow-up icon', () => {
    assert.match(read('src', 'renderer', 'ui', 'icons.ts'), /'arrow-up':\s*\[/);
  });

  it('is built into the page shell and scrolls the content area to the top', () => {
    const app = read('src', 'renderer', 'ui', 'app.ts');
    assert.match(app, /function backToTop\(content: HTMLElement\)/);
    assert.match(app, /topbar\(\), content, backToTop\(content\)/);
    assert.match(app, /content\.scrollTo\(\{ top: 0/);
    assert.match(app, /prefers-reduced-motion/);
    assert.match(app, /scrollTop > BACK_TOP_AFTER_PX/);
  });

  it('is hidden at the top (also for keyboard users) and shown when scrolled', () => {
    const css = read('src', 'renderer', 'static', 'styles.css');
    assert.match(css, /\.back-top\s*\{[^}]*visibility:\s*hidden/);
    assert.match(css, /\.back-top\.show\s*\{[^}]*visibility:\s*visible/);
    assert.match(css, /\.main-col\s*\{[^}]*position:\s*relative/);
  });

  it('uses no inline styles or scripts (the content policy forbids them)', () => {
    const app = read('src', 'renderer', 'ui', 'app.ts');
    const block = app.slice(app.indexOf('function backToTop'), app.indexOf('function typingNow'));
    assert.ok(!/\.style\b|setAttribute\('style'|innerHTML/.test(block));
  });
});
