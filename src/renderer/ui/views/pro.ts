// The Pro page. Without a license (or without the Pro modules in the build) it explains what Pro is and takes the license key.
// With a license and the Pro modules it hands the whole page to the Pro module.

import { LICENSE_CONFIG } from '../../core/license-config.js';
import { proModule } from '../../core/pro-host.js';
import { button, card, openExternal } from '../components.js';
import { h } from '../dom.js';
import { icon } from '../icons.js';
import { tp } from '../pro-strings.js';
import { activateLicense, isPro, notify, removeLicense, showToast } from '../store.js';

let draftKey = '';
let busy = false;
let message: { text: string; ok: boolean } | null = null;

const FEATURES = ['pro.f.gains', 'pro.f.rebalance', 'pro.f.alerts', 'pro.f.telegram', 'pro.f.report', 'pro.f.updates'];

async function activate(): Promise<void> {
  if (busy) return;
  busy = true;
  message = { text: tp('pro.checking'), ok: true };
  notify();
  const result = await activateLicense(draftKey);
  busy = false;
  if (result.ok) {
    draftKey = '';
    message = { text: tp('pro.active'), ok: true };
  } else {
    message = { text: tp(result.reason === 'network' ? 'pro.network' : result.reason === 'not-configured' ? 'pro.notConfigured' : 'pro.invalid'), ok: false };
  }
  notify();
}

function storefront(): HTMLElement {
  const keyInput = h('input', {
    class: 'input mono',
    type: 'text',
    value: draftKey,
    placeholder: tp('pro.keyPlaceholder'),
    spellcheck: 'false',
    autocomplete: 'off',
    'aria-label': tp('pro.keyPlaceholder'),
    oninput: (e: Event) => {
      draftKey = (e.target as HTMLInputElement).value;
    },
    onkeydown: (e: KeyboardEvent) => {
      if (e.key === 'Enter') void activate();
    },
  });
  const buy = LICENSE_CONFIG.buyUrl ? button(tp('pro.buy'), () => openExternal(LICENSE_CONFIG.buyUrl), 'primary', 'star') : h('span', { class: 'muted' }, tp('pro.buyNotYet'));
  const owned = isPro();
  return h(
    'div',
    { class: 'stack' },
    card(tp('pro.title'), [
      h('p', null, tp('pro.tagline')),
      h('h4', { class: 'pro-sub' }, tp('pro.includes')),
      h('ul', { class: 'pro-list' }, ...FEATURES.map((k) => h('li', null, icon('check', 16), h('span', null, tp(k))))),
      h('div', { class: 'pro-buy' }, buy),
    ]),
    card(tp('pro.haveKey'), [
      owned
        ? h('p', null, tp('pro.noModule'))
        : h('div', { class: 'pro-key' }, keyInput, button(busy ? tp('pro.checking') : tp('pro.activate'), () => void activate(), 'primary')),
      message ? h('p', { class: `small ${message.ok ? 'muted' : 'neg'}`, role: 'status' }, message.text) : null,
      h('p', { class: 'muted small' }, tp('pro.privacy')),
      owned
        ? button(tp('pro.remove'), () => {
            removeLicense();
            showToast(tp('pro.removed'));
          })
        : null,
    ]),
  );
}

export function proView(): HTMLElement {
  const mod = proModule();
  if (isPro() && mod) return mod.view();
  return storefront();
}
