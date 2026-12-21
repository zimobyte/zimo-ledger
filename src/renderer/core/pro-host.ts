// The door between the free app and the Pro modules.
// The free app is complete without Pro. The official Pro build adds a folder (src/renderer/pro/, kept in a private repository);
// when that folder is not there, loadProModule() quietly finds nothing and the Pro page only shows what Pro is.

import type { PortfolioSnapshot } from './types.js';

/** What a notification is about, so Pro can decide which ones to mirror to the phone. */
export type NotifyKind = 'price' | 'goal' | 'digest' | 'drop' | 'wallet' | 'pro';

export interface ProModule {
  readonly version: number;
  /** The whole Pro page (tabs). Only shown with a valid license. */
  view(): HTMLElement;
  /** Called after each complete refresh: advanced alerts, rebalance drift. */
  onRefresh?(snapshot: PortfolioSnapshot): void;
  /** Called for every notification the app shows (Pro may copy it to the person's own Telegram bot). */
  mirror?(kind: NotifyKind, title: string, body: string): void;
  /** Clean untrusted saved Pro data. */
  sanitize?(raw: unknown): Record<string, unknown>;
  /** The part of the Pro data that may go into a backup file (no secrets). */
  exportable?(data: Record<string, unknown>): Record<string, unknown>;
}

let current: ProModule | null = null;
let loading: Promise<ProModule | null> | null = null;

export function proModule(): ProModule | null {
  return current;
}

/** Test hook. */
export function setProModule(m: ProModule | null): void {
  current = m;
}

export function loadProModule(): Promise<ProModule | null> {
  loading ??= (async () => {
    try {
      // A variable path on purpose: the free build has no such file and must still compile and run.
      const path = '../pro/index.js';
      const mod = (await import(/* @vite-ignore */ path)) as { default?: ProModule };
      current = mod.default && typeof mod.default.view === 'function' ? mod.default : null;
    } catch {
      current = null;
    }
    return current;
  })();
  return loading;
}
