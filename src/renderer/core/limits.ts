// Free-version limits. They only ever stop ADDING a new item beyond the number; whatever a person already has stays, always.
// They are switched off until Pro can really be bought (set LIMITS_ENABLED to true in the same release that opens the shop).

export const LIMITS_ENABLED = false;

export const FREE_LIMITS = { wallets: 5, alerts: 5, goals: 3, exchanges: 2 } as const;
export type Limited = keyof typeof FREE_LIMITS;

/** True when one more item of this kind may NOT be added. */
export function limitReached(kind: Limited, currentCount: number, pro: boolean, enabled = LIMITS_ENABLED): boolean {
  return enabled && !pro && currentCount >= FREE_LIMITS[kind];
}
