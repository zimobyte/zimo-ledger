# Changelog

All notable changes to ZimoLedger are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.3.0]

- Safety page: scam token, address, link and approval checks; clipboard guard.
- Copies that run from the source code can now update themselves.

## [2.2.1]

### Fixed
- The release workflow had a duplicated setting and GitHub refused to start it. Fixed, and a test now catches repeated settings in any job of the workflow files.
- Three coins in the coin list had no price (Cronos had the wrong id; ICON and MANTRA were removed until their ids are confirmed). Saved data that used the old Cronos id keeps working.
- The live-check summary now shows only what needs attention.

## [2.2.0]

### Added
- **Pro: read your trades straight from Kraken, Coinbase and Binance.** With the read-only key you already connected, Profit & loss can fetch your trade history itself, with no file to export. Reading again adds nothing twice, and a trade that was already imported from that exchange's CSV file is recognized and not counted again. (Binance lists trades only for the coins you hold now, against the common quote coins; import the CSV for older coins.)
- **One-click live verification.** The "Verify live data" GitHub Action (or `npm run live-extra`) now also checks Litecoin, Dogecoin and XRP, that every coin in the coin list has a price, that all seven exchange servers, Polar and Telegram answer, and prints a table of results on the run page.

## [2.1.0]

### Added
- **Exchange accounts (free).** Connect Binance, Coinbase, Kraken, Bybit, OKX, KuCoin or BtcTurk with a read-only API key and see those balances next to your wallets. The key stays on this computer and can only ever be sent to that exchange's own server (the network layer enforces it, and a request that carries a key never follows a redirect). Binance keys that are allowed to withdraw are refused. Coins that are not in the coin list are shown as "not priced yet" instead of being guessed. Exchange keys are never put in backup files.
- **Add many wallets at once.** Paste one address per line (with an optional name).
- **About 70 more coins** in the coin list (exchange coins like FDUSD, TON, SUI, APT, PEPE, WLD and more), so more exchange balances are priced.
- **Pro: phone commands.** Write /portfolio, /movers or /gains to your own Telegram bot and ZimoLedger answers while it is running and unlocked; only your own chat can ask.
- The privacy report lists the exchange servers, and only the ones you connect are contacted.

## [2.0.0]

ZimoLedger Pro. Everything the free app does stays free; Pro is an optional, one-time purchase that adds the things below. The Pro menu item only appears once the shop is open (or a license is entered).

### Added
- **Pro: real profit and loss.** Import the files you exported from Binance (Trade History), Coinbase (Transaction history) and Kraken (trades), or a plain ZimoLedger CSV. Choose FIFO, LIFO, HIFO or average cost; see realized gains by year (short and long term), income from rewards, what you still hold and what it is worth now, and export sales, years, holdings and all trades as CSV for an accountant. Trades in other currencies use a rate you type in; trades paid with another coin can have that coin's price looked up. Anything that cannot be known (selling more than the files show buying, a currency without a rate) is listed, never guessed.
- **Pro: rebalancing.** Set target shares per coin; see how far each is off and exactly what to buy or sell, with an optional notification when a coin drifts too far.
- **Pro: smart alerts.** Rules of up to three conditions that must all be true: 24-hour change, move since now, price, amount held, portfolio value. Each fires once, then waits until it has been false again.
- **Pro: phone alerts.** Copy notifications to your own Telegram bot (choose which kinds). Nothing goes through a ZimoLedger server, and nothing is sent while the screen is hidden or locked.
- **Licenses.** A license key bought from Polar is checked once with Polar and again every two weeks while online; Pro keeps working offline. Only the key is sent. The privacy report lists Polar and Telegram, and they are only contacted if you use Pro.
- Free limits (5 wallets, 5 price alerts, 3 goals) exist in the code but are switched off; they will only ever stop adding new items, never remove what you have.

### Changed
- The release build can add the Pro modules from a separate private repository (see scripts/pro-sync.mjs); without them the app is exactly the free app.

## [1.4.1]

### Added
- **"Back to top" button.** On every page, once you have scrolled down a little, a round button appears in the bottom corner and takes you back to the top of a long list (assets, activity, wallets, market and the rest). It is hidden when you are already at the top and respects the "reduce motion" setting of your system.

### Changed
- README, website and FAQ: profit and loss is described as "in the currency you paid in" (since 1.4.0) and the free-forever wording is clearer: everything the app does today is free and stays free.

## [1.4.0]

### Added
- **Three new networks: Litecoin, Dogecoin and XRP.** Paste an address and the app recognises it (Litecoin: L…, M… and ltc1…; Dogecoin: D…, 9… and A…; XRP: r…). Balances come from key-less public servers (litecoinspace.org, BlockCypher, public XRP Ledger servers) that are now in the allowed list and in the privacy report. XRP shows XRP only (no issued tokens yet). Transaction history is available for Litecoin; Dogecoin and XRP show balances only for now. The Connection test in Settings checks the new servers too.
- **Profit and loss in the currency you paid in.** When you set a buy price you now choose its currency (US dollar, euro, Turkish lira and the other supported ones). Profit, loss and percent are measured in that currency, so someone who bought in lira sees a lira result and not a dollar result converted at today's rate. Totals and the CSV file use dollar equivalents at today's rate. Buy prices saved before stay in US dollars.

## [1.3.2]

### Added
- The new 1.3.0 screens (Risk, Goals, Data health, Privacy report, wallet groups, weekly summary, "where this number comes from") are now translated into all 19 languages.

### Fixed
- Data health no longer says "Refresh once" when your portfolio has only manual holdings: it says there are no networks to check and still judges the age and the prices.
- The Risk page text no longer says "1 largest holdings".

## [1.3.1]

### Fixed
- **In-app update of a big installer failed ("Update not completed").** The download had a fixed time limit of 20 seconds for the whole file, so any installer that took longer (about 115 MB) was cut off on every server. Now only a frozen connection (30 seconds without any data) is stopped; a slow but steady download may take as long as it needs. If you are on 1.2.0 or 1.3.0 install 1.3.1 once by hand; after that updates work by themselves.
- The build workflows switch GitHub's actions to Node 24 (the Node 20 warning).

## [1.3.0]

A big release: trust, risk and organisation. It also contains everything from 1.2.1 below.

### Added
- **Risk page.** How the holdings you own today behaved over 30 or 90 days, next to Bitcoin and Ethereum: change, yearly volatility, biggest drop from a peak, best and worst day. Deposits and withdrawals do not change these numbers, because today's holdings are priced over past days. Also a "if Bitcoin falls 10, 30 or 50 percent" estimate (from beta and correlation) and a concentration check.
- **Data health** (Settings): which network checks worked in the last refresh, which failed and why, which assets have no price, and how old the data is.
- **Privacy report** (Settings): every public server the app may contact, what each one can see (wallet address, coins or only a currency), and how many requests really went out in this session. The list is checked by a test against the allowed hosts of the app.
- **"Where this number comes from"**: click any row in Assets or Staking to see how the balance was read, the price source and the calculation.
- **Goals** (Alerts page): "reach $100,000" or "hold 1 BTC", with progress bars and a notification when a goal is reached (once).
- **Wallet groups**: give wallets a group name (Savings, Trading...) and show one group at a time from the top bar.
- **Weekly summary** notification: percentages only, so nothing private appears on the desktop (Settings, Notifications; off by default).
- Persian translation of all new screens. Other languages show these new texts in English until they are translated.

## [1.2.1]

### Added
- **Portfolio alert:** a desktop notification when the whole portfolio is down 5, 10, 15, 20 or 30 percent or more in 24 hours (Settings, Notifications; off by default). It fires once and arms itself again after the portfolio recovers; the text is generic while balances are hidden or the app is locked. Translated into all 18 other languages.
- **Light update sending:** `npm run update:publish -- --from-github ...` lets your own server download the installers from the GitHub release and check their SHA-256 itself, so from home you only send the two small signed files.

### Fixed
- **"Active networks"** now counts the networks that really hold something in the current view (manual holdings are not a network). Before, it counted every enabled network of every wallet, and showed 0 when only manual holdings existed.
- The build no longer fails on Windows when the project folder has a space in its path.

## [1.2.0]

The app is now called **ZimoLedger** (it was "Zimo Folio"). Same update key, so nothing about how updates are trusted changes.

### Added
- **Exchange and manual holdings:** type the amount of coins held on an exchange or anywhere else; the live price is added automatically (77 popular coins, no API keys). Included in totals, charts and CSV; never raises "money moved" alerts.
- **Profit and loss:** set an average buy price per coin (US dollars, saved only on the computer) and see profit or loss per asset (Assets page) and for the whole portfolio (Portfolio page and CSV).
- **Sortable Assets table** (click any column) and a **"Good to know"** card: concentration in one coin, assets without a price (so a total is never silently too low), biggest 24-hour move.
- **Value history ranges:** 7 days, 30 days, 90 days or all.
- **Light theme**, plus "match system".
- **Encrypted backup:** wallets, manual holdings and buy prices in a password-protected file (AES-256-GCM, PBKDF2-SHA-256 with 600,000 rounds). Importing recognises it by itself.
- **Token approvals check:** one click opens revoke.cash for an EVM wallet.
- **Update servers of your own:** updates can come from your own web server first and GitHub last. Every server serves the same signed files; the highest signed version wins; if one server fails the installer is fetched from the next. A signed manifest can announce new servers ("mirrors") so the project can move without a new installer. New scripts: `update:server`, `update:publish` (safe SSH upload with atomic swap), `update:check`. Setup guide in `server/README.md`.
- **Instant start:** the last portfolio is shown immediately while fresh data loads, and every module is preloaded so the window opens sooner.
- Notice "Updated to version X" after an update was installed.
- 77 coins in the market catalog (was 30); numbers can be typed with dot or comma and with Persian or Arabic digits.
- Pre-flight script `npm run check` (build, all tests, release-file checks) so problems are found on the computer instead of in GitHub.

### Changed
- **Renamed to ZimoLedger** everywhere: app, installer file names, protocol, update paths, documentation. New logo (an eye with a coin).
- GitHub workflows run only when you start them (tag or button), never on pull requests; Windows-only builds by default; Dependabot monthly.
- README rewritten for search engines and AI assistants, with translations in 14 languages and `llms.txt`.

### Security
- Stricter page policy (no inline style blocks), new windows, frames and web views are denied for every page, devices are denied, and the packaged app turns off Electron's run-as-node, Node inspector, extra file privileges and loading code outside the app archive.
- The update downloader now has a 20-second timeout per request and only follows redirects to servers it knows.
- Cached portfolio data from disk is rebuilt field by field and never trusted.

### Fixed
- Several tables and cards keep their colors in both themes; the demo and real data paths share one code path for manual holdings.

## [1.1.0]

### Added
- **Price alerts** for 30 popular coins with desktop notifications (above or below a target price). Checked every two minutes while the app runs.
- **"Money moved" notifications** when a tracked wallet receives or sends about 5 US dollars or more. Generic text while balances are hidden or the app is locked. Networks that failed to load can never cause false alarms.
- **Market page:** a watchlist with live prices and 24-hour change, and current network fees (gwei plus an estimate in your currency) for seven EVM networks and Bitcoin (sat/vB).
- **Portfolio value history** chart, stored only on the computer.
- **ENS names** (`name.eth`) when adding a wallet, resolved on-chain with two read-only calls.
- **12 display currencies** (USD, EUR, GBP, JPY, CNY, KRW, INR, TRY, BRL, CAD, AUD, CHF) with free exchange rates.
- **CSV export** of assets and activity; spreadsheet-formula injection is neutralised.
- **Six extra EVM networks** (Gnosis, Linea, Scroll, zkSync Era, Mantle, Blast), switched off by default, including major stablecoins.
- **Tray icon**, **start with the computer** and **auto-lock** (all optional) and a **Lock** button.
- **In-app updates (Windows installer):** a download-arrow button at the top of every page, a window once a day for 10 days from the first time an update is seen, then a required-update screen. *Update now* downloads, verifies and installs the update and restarts the app by itself. Updates are described by a manifest signed with the owner's Ed25519 key; the installer's SHA-256 must match. macOS, Linux and the portable file open the download page. Builds without a public key have updates switched off.
- Activity history now has a second free source (Routescan) so Avalanche, Mantle and Blast have history and Arbitrum, Optimism and Ethereum survive a Blockscout outage; networks no source can serve are listed with a button to their block explorer instead of an error text.
- **Spam filter in Activity:** incoming dust, zero-value transfers, absurd amounts, look-alike "claim reward" tokens and unknown tokens are hidden by default (with a count and a switch). Zero-value transfers are hidden in both directions; real money you sent is never hidden. Absurdly large or tiny amounts are shown in a readable form.
- Staking leftovers under one dollar follow the same "hide balances under $1" choice as Assets.
- **Persian (فارسی)** as the last language in the list: 18 languages in total.
- Desktop end-to-end test (`scripts/e2e-desktop.mjs`) that exercises the real code paths with an emulated desktop shell, and about 40 new unit tests.
- Dependabot configuration and reproducible installs (`npm ci`) in the workflows once `package-lock.json` is committed.

### Security
- The network bridge now only allows a fixed list of servers (a test keeps it in sync with the data layer); before, any public https host was accepted.
- Saved data is encrypted with the operating system's keychain when a real one is available; an unreadable file is copied aside instead of being overwritten.
- Developer tools are off in the installed app. Files are saved only through the system dialog with a validated name. Desktop notifications go through the main process, so web permissions stay denied.

### Fixed
- **The content area did not scroll with the mouse wheel** in normal-sized windows, so lower parts of long pages (Settings, Assets) could not be reached. A permanent test now checks scrolling on every page.
- The donut chart legend on Portfolio no longer cuts network names off in narrower windows.

### Changed
- Removed the "Check for updates" switch in Settings: the signed update check is part of the app now (see README for what is sent).
- Activity history asks for three networks at a time and retries after a short pause when a free explorer answers "too many requests".
- The default network set is unchanged for existing users; the new networks stay off until you turn them on.
- Wallet export now uses the system *Save as* dialog.

## [1.0.0]

First release.

### Added
- Desktop app for Windows, macOS and Linux (Electron), read-only and private.
- 10 networks: Ethereum, BNB Chain, Polygon, Arbitrum, Optimism, Base, Avalanche, Solana, Bitcoin and TRON.
- Balances for native coins and popular tokens, automatic discovery of every Solana token, and custom EVM tokens by contract address.
- Staked assets: liquid staking tokens, native Solana stake accounts and frozen TRX.
- Prices, 24h change, a 30-day trend, and allocation charts.
- Activity feed with links to the block explorer.
- Multiple wallets, privacy mode, optional PIN lock, export and import of the wallet list, demo mode and a connection test.
- 17 languages, including right-to-left layout for Arabic.
- Narrow, validated network bridge; sandboxed window with a strict Content-Security-Policy.
- Automatic tests, and GitHub workflows that build installers and verify live data sources.
