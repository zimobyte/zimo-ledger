// Texts of the Pro page and of the Pro modules. English is complete; Persian and Turkish are translated; every other language
// shows the English text for these screens (the free app itself is translated into all 19 languages).
// The Pro modules add their own texts with addProStrings().

import { getLanguage } from './i18n.js';

type Table = Record<string, string>;

const tables: Record<string, Table> = {
  en: {
    'pro.title': 'ZimoLedger Pro',
    'pro.tagline': 'Pay once. No account, no subscription. Everything the free app does today stays free.',
    'pro.includes': 'What Pro adds',
    'pro.f.gains': 'Real profit and loss from your exchange files (Binance, Coinbase, Kraken): FIFO, LIFO, HIFO or average cost, and a yearly gains report',
    'pro.f.rebalance': 'Rebalancing: set target percentages and see exactly what to buy or sell',
    'pro.f.alerts': 'Advanced alerts: percent moves, balance rules and combined conditions',
    'pro.f.telegram': 'Phone alerts through your own Telegram bot',
    'pro.f.report': 'Reports and CSV files you can hand to an accountant',
    'pro.f.updates': 'Every 2.x update, and your questions answered first',
    'pro.buy': 'Buy Pro',
    'pro.buyNotYet': 'Pro is not on sale yet.',
    'pro.haveKey': 'Already have a license key?',
    'pro.keyPlaceholder': 'Paste your license key',
    'pro.activate': 'Activate',
    'pro.checking': 'Checking…',
    'pro.active': 'Pro is active. Thank you!',
    'pro.invalid': 'This key is not valid, or it was refunded.',
    'pro.network': 'Could not reach the license server. Check your internet connection and try again.',
    'pro.notConfigured': 'This build is not set up to check licenses yet.',
    'pro.noModule': 'Your license is valid, but this app was built without the Pro modules. Install the official ZimoLedger Pro installer.',
    'pro.remove': 'Remove the license from this computer',
    'pro.removed': 'License removed.',
    'pro.privacy': 'Activating sends only your license key to Polar: once, and again every two weeks while you are online. Pro keeps working offline.',
    'pro.limit': 'The free version holds up to {n} {what}. Pro removes the limit; what you already have stays.',
    'pro.what.wallets': 'wallets',
    'pro.what.alerts': 'price alerts',
    'pro.what.goals': 'goals',
    'pro.what.exchanges': 'exchange accounts',
    'pro.proBadge': 'Pro',
  },
  fa: {
    'pro.title': 'ZimoLedger Pro',
    'pro.tagline': 'یک بار پرداخت. بدون حساب و بدون اشتراک. هر چیزی که برنامه‌ی رایگان امروز دارد رایگان می‌ماند.',
    'pro.includes': 'Pro چه چیزهایی اضافه می‌کند',
    'pro.f.gains': 'سود و زیان واقعی از فایل‌های صرافی (Binance، Coinbase، Kraken): روش FIFO، LIFO، HIFO یا میانگین و گزارش سالانه',
    'pro.f.rebalance': 'ریبالانس: درصد هدف بگذار و ببین دقیقاً چه چیزی بخری یا بفروشی',
    'pro.f.alerts': 'هشدار پیشرفته: حرکت درصدی، شرط موجودی و شرط‌های ترکیبی',
    'pro.f.telegram': 'هشدار روی گوشی با ربات تلگرام خودت',
    'pro.f.report': 'گزارش و فایل CSV که می‌شود به حسابدار داد',
    'pro.f.updates': 'همه‌ی آپدیت‌های ۲.x و پاسخ سریع‌تر به سؤال‌هایت',
    'pro.buy': 'خرید Pro',
    'pro.buyNotYet': 'Pro هنوز برای فروش نیست.',
    'pro.haveKey': 'کلید مجوز داری؟',
    'pro.keyPlaceholder': 'کلید مجوز را اینجا بچسبان',
    'pro.activate': 'فعال‌سازی',
    'pro.checking': 'در حال بررسی…',
    'pro.active': 'Pro فعال است. ممنون!',
    'pro.invalid': 'این کلید معتبر نیست یا پولش برگردانده شده.',
    'pro.network': 'به سرور مجوز وصل نشد. اینترنت را بررسی کن و دوباره امتحان کن.',
    'pro.notConfigured': 'این نسخه هنوز برای بررسی مجوز تنظیم نشده.',
    'pro.noModule': 'مجوزت معتبر است ولی این برنامه بدون بخش‌های Pro ساخته شده. نصب‌کننده‌ی رسمی ZimoLedger Pro را نصب کن.',
    'pro.remove': 'حذف مجوز از این کامپیوتر',
    'pro.removed': 'مجوز حذف شد.',
    'pro.privacy': 'فعال‌سازی فقط کلید مجوزت را به Polar می‌فرستد: یک بار، و هر دو هفته یک بار وقتی آنلاینی. Pro بدون اینترنت هم کار می‌کند.',
    'pro.limit': 'نسخه‌ی رایگان تا {n} {what} نگه می‌دارد. Pro سقف را برمی‌دارد؛ چیزهایی که الان داری سر جایشان می‌مانند.',
    'pro.what.wallets': 'کیف پول',
    'pro.what.alerts': 'هشدار قیمت',
    'pro.what.goals': 'هدف',
    'pro.what.exchanges': 'حساب صرافی',
    'pro.proBadge': 'Pro',
  },
  tr: {
    'pro.title': 'ZimoLedger Pro',
    'pro.tagline': 'Bir kez öde. Hesap yok, abonelik yok. Ücretsiz uygulamanın bugün yaptığı her şey ücretsiz kalır.',
    'pro.includes': 'Pro neler ekler',
    'pro.f.gains': 'Borsa dosyalarından (Binance, Coinbase, Kraken) gerçek kâr ve zarar: FIFO, LIFO, HIFO veya ortalama maliyet ve yıllık kazanç raporu',
    'pro.f.rebalance': 'Yeniden dengeleme: hedef yüzdeleri belirle, tam olarak neyi alıp satacağını gör',
    'pro.f.alerts': 'Gelişmiş uyarılar: yüzde hareketleri, bakiye kuralları ve birleşik koşullar',
    'pro.f.telegram': 'Kendi Telegram botunla telefon uyarıları',
    'pro.f.report': 'Muhasebeciye verebileceğin raporlar ve CSV dosyaları',
    'pro.f.updates': 'Tüm 2.x güncellemeleri ve sorularına öncelikli yanıt',
    'pro.buy': 'Pro’yu satın al',
    'pro.buyNotYet': 'Pro henüz satışta değil.',
    'pro.haveKey': 'Lisans anahtarın var mı?',
    'pro.keyPlaceholder': 'Lisans anahtarını yapıştır',
    'pro.activate': 'Etkinleştir',
    'pro.checking': 'Kontrol ediliyor…',
    'pro.active': 'Pro etkin. Teşekkürler!',
    'pro.invalid': 'Bu anahtar geçerli değil ya da ücreti iade edilmiş.',
    'pro.network': 'Lisans sunucusuna ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.',
    'pro.notConfigured': 'Bu sürüm henüz lisans kontrolü için ayarlanmadı.',
    'pro.noModule': 'Lisansın geçerli ama bu uygulama Pro modülleri olmadan derlenmiş. Resmi ZimoLedger Pro yükleyicisini kur.',
    'pro.remove': 'Lisansı bu bilgisayardan kaldır',
    'pro.removed': 'Lisans kaldırıldı.',
    'pro.privacy': 'Etkinleştirme Polar’a yalnızca lisans anahtarını gönderir: bir kez, ardından çevrimiçi olduğunda iki haftada bir. Pro çevrimdışı da çalışır.',
    'pro.limit': 'Ücretsiz sürüm en fazla {n} {what} tutar. Pro sınırı kaldırır; şu an sahip olduklarının hepsi kalır.',
    'pro.what.wallets': 'cüzdan',
    'pro.what.alerts': 'fiyat uyarısı',
    'pro.what.goals': 'hedef',
    'pro.what.exchanges': 'borsa hesabı',
    'pro.proBadge': 'Pro',
  },
};

/** Called by the Pro modules to add their own texts. */
export function addProStrings(lang: string, dict: Table): void {
  tables[lang] = { ...(tables[lang] ?? {}), ...dict };
}

export function tp(key: string, vars?: Record<string, string | number>): string {
  const text = tables[getLanguage()]?.[key] ?? tables.en[key] ?? key;
  return vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)) : text;
}
