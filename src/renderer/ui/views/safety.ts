import { checkSafety, findLookalike, SAFETY_CHAINS, worsened, type SafetyResult } from '../../core/safety.js';
import { fetchApprovals } from '../../core/approvals.js';
import { looksLikeSecret, urlFindings } from '../../core/links.js';
import { h, mount } from '../dom.js';
import { desktopNotify, state } from '../store.js';

const IDS: Record<string, number> = { ethereum: 1, bsc: 56, base: 8453, arbitrum: 42161, polygon: 137 };
interface Watched { chain: number; address: string; last: SafetyResult }
const watched = (): Watched[] => { try { return JSON.parse(localStorage.getItem('safety-watch') ?? '[]') as Watched[]; } catch { return []; } };
const save = (list: Watched[]): void => localStorage.setItem('safety-watch', JSON.stringify(list.slice(-20)));

async function recheck(): Promise<void> {
  for (const w of watched()) {
    try {
      const now = await checkSafety('token', w.chain, w.address);
      const bad = worsened(w.last, now);
      if (bad.length) await desktopNotify('Token warning', `${w.address.slice(0, 8)}… ${bad.join(', ')}`);
      if (now.verdict !== 'unknown') save(watched().map((x) => (x.address === w.address && x.chain === w.chain ? { ...x, last: now } : x)));
    } catch { /* try again next time */ }
  }
}
setInterval(() => void recheck(), 600_000);

const EN = { title: 'Safety check', address: 'Address', toAddress: 'Before sending money', token: 'Token contract', run: 'Check', wait: 'Checking…',
  invalid: 'Enter a valid 0x address.', failed: 'Could not check. This does not mean it is safe.', danger: 'DANGER. Do not use it.', caution: 'Be careful.',
  clean: 'No report found. That is not a guarantee.', unknown: 'No data. Treat it as not safe.', twin: 'Do not send! It only looks like your saved wallet: ',
  link: 'Website link', perms: 'Approvals of a wallet', secret: 'This looks like a seed phrase or private key. It was cleared. Never paste it anywhere.',
  none: 'No open approvals found.', revoke: 'Remove risky ones at revoke.cash', guard: 'Warn me about the clipboard (look-alike addresses, seed phrases)', linkOk: 'No warning signs. That is not a guarantee.' };
const MORE_EN = { mine: 'Scan the tokens in my wallets', watch: 'Watch this token', watching: 'Watching. You get an alert if it gets worse.',
  phone: 'Phone alerts: Discord webhook URL, or Telegram "BOT_TOKEN CHAT_ID" (empty = off)', saveIt: 'Save', saved: 'Saved.', bad: 'Not a valid value.', nothing: 'No tokens to scan yet. Add a wallet first.' };
const MORE_FA: typeof MORE_EN = { mine: 'بررسی توکن‌های کیف پول‌هایم', watch: 'این توکن را زیر نظر بگیر', watching: 'زیر نظر است. اگر بدتر شود هشدار می‌گیرید.',
  phone: 'هشدار روی گوشی: آدرس وب‌هوک دیسکورد، یا «توکن‌ربات شناسه‌چت» تلگرام (خالی = خاموش)', saveIt: 'ذخیره', saved: 'ذخیره شد.', bad: 'مقدار درست نیست.', nothing: 'هنوز توکنی نیست. اول کیف پول اضافه کنید.' };

async function scanMine(out: HTMLElement, s: typeof EN, m: typeof MORE_EN): Promise<void> {
  const seen = new Set<string>();
  const list = (state.snapshot?.holdings ?? []).filter((x) => x.address && IDS[x.chainId] && !seen.has(x.chainId + x.address) && seen.add(x.chainId + x.address)).slice(0, 30);
  if (!list.length) return mount(out, h('p', null, m.nothing));
  const rank = { danger: 0, caution: 1, unknown: 2, clean: 3 };
  const rows: { symbol: string; r: SafetyResult }[] = [];
  for (const x of list) {
    mount(out, h('p', { class: 'muted' }, `${s.wait} ${rows.length + 1}/${list.length}`));
    try { rows.push({ symbol: x.symbol, r: await checkSafety('token', IDS[x.chainId]!, x.address!) }); } catch { rows.push({ symbol: x.symbol, r: { verdict: 'unknown', reasons: [] } }); }
  }
  mount(out, h('div', { class: 'card' }, ...rows.sort((a, b) => rank[a.r.verdict] - rank[b.r.verdict]).map((x) => h('div', null, h('strong', null, x.symbol), ` — ${s[x.r.verdict]}`))));
}

const FA: typeof EN = { title: 'بررسی امنیت', address: 'آدرس', toAddress: 'قبل از ارسال پول', token: 'قرارداد توکن', run: 'بررسی', wait: 'در حال بررسی…',
  invalid: 'یک آدرس درست با 0x وارد کنید.', failed: 'بررسی نشد. این یعنی امن بودنش معلوم نیست.', danger: 'خطر! استفاده نکنید.', caution: 'احتیاط کنید.',
  clean: 'گزارشی پیدا نشد. این تضمین نیست.', unknown: 'اطلاعاتی نیست. امن حسابش نکنید.', twin: 'ارسال نکنید! فقط شبیه این کیف پول ذخیره‌شده‌ی شماست: ',
  link: 'لینک سایت', perms: 'مجوزهای یک کیف پول', secret: 'این شبیه عبارت بازیابی یا کلید خصوصی است و پاک شد. هیچ‌جا آن را وارد نکنید.',
  none: 'مجوز بازی پیدا نشد.', revoke: 'خطرناک‌ها را در revoke.cash حذف کنید', guard: 'درباره‌ی کلیپ‌بورد هشدار بده (آدرس شبیه، عبارت بازیابی)', linkOk: 'نشانه‌ی خطری نبود. این تضمین نیست.' };

// The app redraws pages on refresh; keep one form so typed text is never lost.
let kept: { lang: string; el: HTMLElement } | null = null;
export function safetyView(): HTMLElement {
  const lang = document.documentElement.lang;
  if (!kept || kept.lang !== lang) kept = { lang, el: buildSafety() };
  return kept.el;
}

function buildSafety(): HTMLElement {
  const fa = document.documentElement.lang === 'fa';
  const s = fa ? FA : EN;
  const m = fa ? MORE_FA : MORE_EN;
  const kind = h('select', { class: 'input' }, h('option', { value: 'address' }, s.toAddress), h('option', { value: 'token' }, s.token), h('option', { value: 'link' }, s.link), h('option', { value: 'perms' }, s.perms), h('option', { value: 'mine' }, m.mine));
  const chain = h('select', { class: 'input' }, ...SAFETY_CHAINS.map(([id, name]) => h('option', { value: id }, name)));
  const out = h('div', { role: 'status' });
  const input = h('input', { class: 'input mono', type: 'text', dir: 'ltr', placeholder: '0x…', spellcheck: 'false', 'aria-label': s.address, oninput: () => {
    if (!looksLikeSecret(input.value)) return mount(out, warning());
    input.value = '';
    mount(out, h('p', { class: 'card', style: 'color:#e5484d' }, s.secret));
  } });
  const warning = (): Node | null => {
    const twin = kind.value === 'address' ? findLookalike(input.value, state.wallets) : null;
    return twin ? h('p', { class: 'card', style: 'color:#e5484d;font-weight:600' }, s.twin + twin.label, h('br'), h('span', { class: 'mono', dir: 'ltr' }, twin.address)) : null;
  };
  const show = (r: SafetyResult): void => {
    // a lookalike is never shown as clean
    if (warning() && r.verdict !== 'danger') return mount(out, warning());
    mount(out, warning(), h('div', { class: 'card' }, h('strong', null, s[r.verdict]), ...r.reasons.map((x) => h('div', { class: 'muted small', dir: 'ltr' }, x.replace(/_/g, ' ')))));
  };
  const run = h('button', { class: 'btn', type: 'button', onclick: async () => {
    const asked = input.value;
    if (kind.value === 'mine') return void scanMine(out, s, m);
    if (kind.value === 'link') {
      const found = urlFindings(asked.trim());
      const bad = found.some((f) => f.sev === 'danger');
      return mount(out, h('div', { class: 'card' }, h('strong', null, bad ? s.danger : found.length ? s.caution : s.linkOk), ...found.map((f) => h('div', { class: 'muted small', dir: 'ltr' }, f.code.replace('url_', '').replace(/_/g, ' ')))));
    }
    mount(out, warning(), h('p', { class: 'muted' }, s.wait));
    try {
      if (kind.value === 'perms') {
        const list = await fetchApprovals(Number(chain.value), asked);
        if (input.value !== asked) return;
        return mount(out, h('div', { class: 'card' }, h('strong', null, list.length ? s.revoke : s.none), ...list.slice(0, 100).map((a) =>
          h('div', { class: 'small', dir: 'ltr', style: a.level === 'danger' ? 'color:#e5484d' : '' }, `${a.tokenSymbol} → ${a.spenderName ?? a.spender}${a.unlimited ? ' (unlimited)' : ''} · ${a.level}`))));
      }
      const r = await checkSafety(kind.value as 'token' | 'address', Number(chain.value), asked);
      if (input.value !== asked) return;
      show(r);
      if (kind.value === 'token' && r.verdict !== 'unknown') {
        const add = h('button', { class: 'btn ghost', type: 'button', onclick: () => {
          const address = asked.trim().toLowerCase();
          save([...watched().filter((x) => x.address !== address), { chain: Number(chain.value), address, last: r }]);
          add.replaceWith(h('p', null, m.watching));
        } }, m.watch);
        out.append(add);
      }
    } catch (e) {
      mount(out, warning(), h('p', null, (e as Error).message === 'invalid' ? s.invalid : s.failed));
    }
  } }, s.run);
  kind.addEventListener('change', () => mount(out, warning()));
  const bridge = (window as unknown as { holdsight?: { clipboardGuard?: (on?: boolean) => Promise<boolean> } }).holdsight;
  const box = h('input', { type: 'checkbox', onchange: () => void bridge?.clipboardGuard?.(box.checked) });
  void bridge?.clipboardGuard?.().then((on) => { box.checked = on; });
  const phone = (window as unknown as { holdsight?: { setPhone?: (v: string) => Promise<boolean> } }).holdsight;
  const target = h('input', { class: 'input', type: 'password', dir: 'ltr', 'aria-label': m.phone });
  const note = h('span', { class: 'muted small' });
  const keep = h('button', { class: 'btn ghost', type: 'button', onclick: async () => mount(note, (await phone?.setPhone?.(target.value)) ? m.saved : m.bad) }, m.saveIt);
  return h('section', { style: 'max-width:600px' }, h('h1', null, s.title), h('div', { class: 'card', style: 'display:grid;gap:10px;margin-bottom:12px' }, kind, chain, input, run), h('label', { class: 'card', style: 'display:block;margin-bottom:12px' }, box, ' ' + s.guard), h('div', { class: 'card', style: 'display:grid;gap:10px;margin-bottom:12px' }, h('div', { class: 'small' }, m.phone), target, h('div', null, keep, ' ', note)), out);
}
