// The "Exchange accounts" card on the Wallets page: connect an exchange with a read-only key, see when it was read, disconnect.

import { manualFromExchanges, exchangeName } from '../../core/exchange-conns.js';
import { EXCHANGES, exchangeDef, type ExchangeKind } from '../../core/exchanges.js';
import { button, card, confirmDialog, fmt } from '../components.js';
import { h } from '../dom.js';
import '../exchange-strings.js';
import { tp } from '../pro-strings.js';
import { connectExchange, guardLimit, notify, refresh, removeExchange, state } from '../store.js';

let kind: ExchangeKind = 'binance';
let label = '';
let key = '';
let secret = '';
let pass = '';
let busy = false;
let message: { text: string; ok: boolean } | null = null;

async function connect(): Promise<void> {
  if (busy || !guardLimit('exchanges')) return;
  busy = true;
  message = null;
  notify();
  const r = await connectExchange(kind, label.trim(), { key: key.trim(), secret: kind === 'coinbase' ? secret.trim() : secret.trim(), pass: pass.trim() });
  busy = false;
  if (r.ok) {
    message = { text: tp('x.ok'), ok: true };
    label = key = secret = pass = '';
  } else message = { text: tp(`x.err.${r.reason}`), ok: false };
  notify();
}

function connectionRow(c: (typeof state.exchanges)[number], unpriced: string[]): HTMLElement {
  return h(
    'div',
    { class: 'wallet-row' },
    h(
      'div',
      { class: 'wallet-main' },
      h('div', null, h('strong', null, c.label || exchangeName(c)), ' ', h('span', { class: 'chip' }, exchangeName(c))),
      h('div', { class: 'small muted' }, c.syncedAt > 0 ? `${tp('x.synced', { when: fmt.ago(c.syncedAt) })} · ${tp('x.coins', { n: c.balances.length })}` : tp('x.never')),
      c.error ? h('div', { class: 'small neg', role: 'status' }, tp(`x.status.${c.error}`)) : null,
      c.canWithdraw ? h('div', { class: 'small neg' }, tp('x.warnWithdraw')) : null,
      unpriced.length > 0 ? h('div', { class: 'small muted' }, tp('x.unpriced', { list: unpriced.slice(0, 12).join(', ') + (unpriced.length > 12 ? '…' : '') })) : null,
    ),
    h(
      'div',
      { class: 'wallet-actions' },
      button(tp('x.sync'), () => void refresh(), 'ghost'),
      button(tp('x.remove'), () => {
        void confirmDialog(tp('x.removeConfirm', { name: c.label || exchangeName(c) }), tp('x.remove')).then((ok) => ok && removeExchange(c.id));
      }, 'danger'),
    ),
  );
}

export function exchangesCard(): HTMLElement {
  const def = exchangeDef(kind)!;
  const coinbase = kind === 'coinbase';
  const unpriced = manualFromExchanges(state.exchanges).unpriced;
  const input = (value: string, placeholder: string, onInput: (v: string) => void, type = 'text') =>
    h('input', { class: 'input mono', type, value, placeholder, autocomplete: 'off', spellcheck: 'false', 'aria-label': placeholder, oninput: (e: Event) => onInput((e.target as HTMLInputElement).value) });
  return card(tp('x.title'), [
    h('p', { class: 'muted' }, tp('x.help')),
    h('p', { class: 'muted small' }, tp('x.rule')),
    state.exchanges.length === 0 ? h('p', { class: 'muted' }, tp('x.none')) : h('div', null, ...state.exchanges.map((c) => connectionRow(c, unpriced.get(c.id) ?? []))),
    h('h4', { class: 'pro-sub' }, tp('x.add')),
    h(
      'div',
      { class: 'stack' },
      h('select', { class: 'input', 'aria-label': tp('x.exchange'), onchange: (e: Event) => {
        kind = (e.target as HTMLSelectElement).value as ExchangeKind;
        message = null;
        notify();
      } }, ...EXCHANGES.map((x) => h('option', { value: x.kind, ...(x.kind === kind ? { selected: '' } : {}) }, x.name))),
      h('p', { class: 'muted small' }, tp(`x.how.${kind}`)),
      input(label, tp('x.label'), (v) => (label = v)),
      input(key, coinbase ? tp('x.keyCoinbase') : tp('x.key'), (v) => (key = v)),
      coinbase
        ? h('textarea', { class: 'input mono', rows: 4, spellcheck: 'false', autocomplete: 'off', placeholder: tp('x.secretCoinbase'), 'aria-label': tp('x.secretCoinbase'), oninput: (e: Event) => (secret = (e.target as HTMLTextAreaElement).value) }, secret)
        : input(secret, tp('x.secret'), (v) => (secret = v), 'password'),
      def.pass ? input(pass, tp('x.pass'), (v) => (pass = v), 'password') : null,
      message ? h('p', { class: `small ${message.ok ? 'muted' : 'neg'}`, role: 'alert' }, message.text) : null,
      h('div', { class: 'row-form' }, button(busy ? tp('x.testing') : tp('x.connect'), () => void connect(), 'primary', 'plus')),
    ),
  ]);
}
