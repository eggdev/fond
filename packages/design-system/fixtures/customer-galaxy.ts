import type {
  AccountStatus,
  GalaxyAccount,
  GalaxyGrouping,
} from '@repo/design-system/ui/block-customer-galaxy-options';

/** Sample book of 1,800 clinic accounts for BlockCustomerGalaxy, in dollars a month. */
const galaxyRng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

const GALAXY_PLANS = ['Solo', 'Team', 'Group'] as const;
const GALAXY_HEALTHS = ['Healthy', 'Steady', 'At risk', 'Leaving'] as const;
const GALAXY_REGIONS = ['North', 'Wales', 'South', 'Scotland', 'Midlands'] as const;
const GALAXY_INDUSTRIES = ['Family practice', 'Vets', 'Dental', 'Physio', 'Therapy'] as const;

type GalaxyPlan = (typeof GALAXY_PLANS)[number];
type GalaxyHealth = (typeof GALAXY_HEALTHS)[number];
type GalaxyRegion = (typeof GALAXY_REGIONS)[number];
type GalaxyIndustry = (typeof GALAXY_INDUSTRIES)[number];

type Account = {
  readonly id: number;
  readonly name: string;
  readonly plan: GalaxyPlan;
  readonly region: GalaxyRegion;
  readonly health: GalaxyHealth;
  readonly industry: GalaxyIndustry;
  readonly revenue: number;
};

const FIRST = [
  'Pine Court',
  'Elm Row',
  'Mill Lane',
  'Harbour',
  'Castle',
  'Orchard',
  'Riverside',
  'Northgate',
  'Quay',
  'Beacon',
  'Lantern',
  'Willow',
  'Maple',
  'Cedar',
  'Birch',
  'Ashfield',
  'Brook',
  'Hollin',
  'Foxglove',
  'Heron',
  'Kestrel',
  'Linden',
  'Meadow',
  'Oakhill',
  'Primrose',
  'Rowan',
  'Sycamore',
  'Thistle',
  'Wren',
  'Yarrow',
  'Larkfield',
  'Bramble',
  'Copper',
  'Dovecote',
  'Eastgate',
  'Fernhill',
];
const SECOND = [
  'Street',
  'Park',
  'Court',
  'Green',
  'Hill',
  'Gate',
  'Cross',
  'Vale',
  'Row',
  'Close',
  'Mews',
  'Fields',
];
const SUFFIX: globalThis.Record<GalaxyIndustry, string> = {
  'Family practice': 'Family Practice',
  Vets: 'Vets',
  Dental: 'Dental',
  Physio: 'Physio',
  Therapy: 'Therapy',
};

const shuffled = <T>(items: ReadonlyArray<T>, rand: () => number): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const a = out[i];
    const b = out[j];
    if (a !== undefined && b !== undefined) {
      out[i] = b;
      out[j] = a;
    }
  }
  return out;
};

const spread = <K extends string>(
  entries: ReadonlyArray<readonly [K, number]>,
  rand: () => number,
): K[] =>
  shuffled(
    entries.flatMap(([key, count]) => globalThis.Array.from({ length: count }, () => key)),
    rand,
  );

const PLAN_COUNTS: ReadonlyArray<readonly [GalaxyPlan, number]> = [
  ['Solo', 994],
  ['Team', 573],
  ['Group', 233],
];
const HEALTH_COUNTS: ReadonlyArray<readonly [GalaxyHealth, number]> = [
  ['Healthy', 936],
  ['Steady', 521],
  ['At risk', 234],
  ['Leaving', 109],
];
const REGION_COUNTS: ReadonlyArray<readonly [GalaxyRegion, number]> = [
  ['North', 372],
  ['Wales', 368],
  ['South', 365],
  ['Scotland', 350],
  ['Midlands', 345],
];
const INDUSTRY_COUNTS: ReadonlyArray<readonly [GalaxyIndustry, number]> = [
  ['Family practice', 375],
  ['Vets', 369],
  ['Dental', 368],
  ['Physio', 361],
  ['Therapy', 327],
];

const PLAN_REVENUE: globalThis.Record<GalaxyPlan, number> = {
  Solo: 68_289,
  Team: 144_845,
  Group: 200_740,
};
const PLAN_FLOOR: globalThis.Record<GalaxyPlan, number> = { Solo: 12, Team: 90, Group: 260 };

const GALAXY_N = 1800;

const ACCOUNTS: ReadonlyArray<Account> = (() => {
  const next = galaxyRng(20_261_111);
  const plans = spread(PLAN_COUNTS, next);
  const healths = spread(HEALTH_COUNTS, next);
  const regions = spread(REGION_COUNTS, next);
  const industries = spread(INDUSTRY_COUNTS, next);
  const combos = FIRST.flatMap((a) => SECOND.map((b) => `${a} ${b}`));
  const pools: globalThis.Record<GalaxyIndustry, string[]> = {
    'Family practice': shuffled(combos, next),
    Vets: shuffled(combos, next),
    Dental: shuffled(combos, next),
    Physio: shuffled(combos, next),
    Therapy: shuffled(combos, next),
  };

  const weights = globalThis.Array.from({ length: GALAXY_N }, () =>
    Math.exp((next() + next() + next() - 1.5) * 1.1),
  );
  const byPlan: globalThis.Record<GalaxyPlan, number[]> = { Solo: [], Team: [], Group: [] };
  for (const [i, p] of plans.entries()) {
    byPlan[p].push(i);
  }

  const revenue = globalThis.Array.from({ length: GALAXY_N }, () => 0);
  for (const plan of GALAXY_PLANS) {
    const ids = byPlan[plan];
    const total = PLAN_REVENUE[plan];
    const floor = PLAN_FLOOR[plan];
    const sum = ids.reduce((acc, i) => acc + (weights[i] ?? 0), 0);
    const spare = total - floor * ids.length;
    for (const i of ids) {
      revenue[i] = floor + Math.floor(((weights[i] ?? 0) / sum) * spare);
    }
    let left = total - ids.reduce((acc, i) => acc + (revenue[i] ?? 0), 0);
    for (let k = 0; left > 0; k = (k + 1) % ids.length, left--) {
      const id = ids[k];
      if (id !== undefined) {
        revenue[id] = (revenue[id] ?? 0) + 1;
      }
    }
  }

  return globalThis.Array.from({ length: GALAXY_N }, (_, i) => {
    const industry = industries[i] ?? 'Family practice';
    const name = pools[industry].pop() ?? 'Clinic';
    return {
      id: i,
      name: `${name} ${SUFFIX[industry]}`,
      plan: plans[i] ?? 'Solo',
      region: regions[i] ?? 'North',
      health: healths[i] ?? 'Healthy',
      industry,
      revenue: revenue[i] ?? 0,
    };
  });
})();

const STATUS: globalThis.Record<GalaxyHealth, AccountStatus> = {
  Healthy: 'healthy',
  Steady: 'steady',
  'At risk': 'risk',
  Leaving: 'leaving',
};

const valuesOf = (list: ReadonlyArray<string>) => list.map((v) => ({ id: v, label: v }));

export const galaxyGroupings: ReadonlyArray<GalaxyGrouping> = [
  { id: 'plan', label: 'Plan', values: valuesOf(GALAXY_PLANS) },
  { id: 'region', label: 'Region', values: valuesOf(GALAXY_REGIONS) },
  {
    id: 'health',
    label: 'Health',
    values: GALAXY_HEALTHS.map((v) => ({ id: v, label: v, status: STATUS[v] })),
  },
  { id: 'industry', label: 'Industry', values: valuesOf(GALAXY_INDUSTRIES) },
];

export const galaxyAccounts: ReadonlyArray<GalaxyAccount> = ACCOUNTS.map((a) => ({
  id: `account-${a.id}`,
  name: a.name,
  revenue: a.revenue,
  status: STATUS[a.health],
  groups: { plan: a.plan, region: a.region, health: a.health, industry: a.industry },
}));
