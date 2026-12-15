import type { AccountStatus } from '@repo/design-system/ui/block-customer-galaxy-options';

export const galaxyRng = (seed: number) => {
  let s = Math.trunc(seed) || 1;
  return () => {
    s = Math.trunc(s + 0x6d_2b_79_f5);
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The account statuses, healthiest first; a dot's color is its status role. */
export const STATUSES: ReadonlyArray<AccountStatus> = ['healthy', 'steady', 'risk', 'leaving'];

/** Accounts and their groupings as the layout and scene read them. */
export type GalaxyWorld = {
  readonly accounts: ReadonlyArray<{
    readonly name: string;
    readonly revenue: number;
    readonly status: AccountStatus;
    readonly groups: Readonly<globalThis.Record<string, string>>;
  }>;
  readonly groupings: ReadonlyArray<{
    readonly id: string;
    readonly values: ReadonlyArray<{ readonly id: string; readonly label: string }>;
  }>;
  /** The one cluster's name when nothing groups the accounts. */
  readonly all: string;
};
