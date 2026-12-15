import * as BlockCustomerGalaxyWorld from '@repo/design-system/ui/block-customer-galaxy-world';
import type { GalaxyWorld } from '@repo/design-system/ui/block-customer-galaxy-world';

type GalaxyCluster = {
  readonly key: string;
  readonly label: string;
  readonly count: number;
  readonly revenue: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly members: ReadonlyArray<number>;
};

export type GalaxyLayout = {
  readonly group: string;
  readonly clusters: ReadonlyArray<GalaxyCluster>;
  readonly of: Uint8Array;
  readonly pos: Float32Array;
  readonly bound: number;
};

/** The cluster keys and names of a grouping, or the one cluster of `all`. */
const groupOf = (world: GalaxyWorld, group: string) => {
  const grouping = world.groupings.find((g) => g.id === group);
  return grouping === undefined
    ? { keys: [world.all], names: [world.all], keyOf: () => world.all }
    : {
        keys: grouping.values.map((v) => v.id),
        names: grouping.values.map((v) => v.label),
        keyOf: (a: GalaxyWorld['accounts'][number]) => a.groups[grouping.id] ?? '',
      };
};

const AREA = 0.056;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const repelPair = (
  cx: number[],
  cy: number[],
  radii: ReadonlyArray<number>,
  i: number,
  j: number,
  gap: number,
) => {
  const dx = (cx[j] ?? 0) - (cx[i] ?? 0);
  const dy = (cy[j] ?? 0) - (cy[i] ?? 0);
  const d = Math.hypot(dx, dy) || 1e-3;
  const want = (radii[i] ?? 0) + (radii[j] ?? 0) + gap;
  if (d < want) {
    const push = (want - d) / 2;
    cx[i] = (cx[i] ?? 0) - (dx / d) * push;
    cy[i] = (cy[i] ?? 0) - (dy / d) * push;
    cx[j] = (cx[j] ?? 0) + (dx / d) * push;
    cy[j] = (cy[j] ?? 0) + (dy / d) * push;
  }
};

const relaxClusterCenters = (
  cx: number[],
  cy: number[],
  radii: ReadonlyArray<number>,
  count: number,
) => {
  const gap = 0.95;
  for (let step = 0; step < 400; step++) {
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        repelPair(cx, cy, radii, i, j, gap);
      }
    }
    for (let i = 0; i < count; i++) {
      cx[i] = (cx[i] ?? 0) * 0.995;
      cy[i] = (cy[i] ?? 0) * 0.995;
    }
  }
  const mx = cx.reduce((a, b) => a + b, 0) / count;
  const my = cy.reduce((a, b) => a + b, 0) / count;
  for (let i = 0; i < count; i++) {
    cx[i] = (cx[i] ?? 0) - mx;
    cy[i] = (cy[i] ?? 0) - my;
  }
};

const buildLayout = (world: GalaxyWorld, group: string): GalaxyLayout => {
  const { accounts } = world;
  const { keys, names, keyOf } = groupOf(world, group);
  const rawMembers: number[][] = keys.map(() => []);
  const of = new Uint8Array(accounts.length);
  for (const [id, a] of accounts.entries()) {
    const k = Math.max(0, keys.indexOf(keyOf(a)));
    rawMembers[k]?.push(id);
    of[id] = k;
  }
  const members = rawMembers.map((m) =>
    m.toSorted((p, q) => (accounts[q]?.revenue ?? 0) - (accounts[p]?.revenue ?? 0)),
  );
  const order = keys
    .map((_, i) => i)
    .toSorted((p, q) =>
      keys.length === 1 ? 0 : (members[q]?.length ?? 0) - (members[p]?.length ?? 0),
    );
  const radii = keys.map((_, i) => AREA * Math.sqrt(members[i]?.length ?? 0));
  const cx = keys.map(() => 0);
  const cy = keys.map(() => 0);

  if (keys.length > 1) {
    const ring = radii.reduce((a, b) => a + b, 0) / (keys.length > 3 ? 1.6 : 1.2);
    for (const [slot, k] of order.entries()) {
      const angle =
        Math.PI / 2 - (slot * 2 * Math.PI) / keys.length + (keys.length === 4 ? Math.PI / 4 : 0);
      cx[k] = Math.cos(angle) * ring;
      cy[k] = Math.sin(angle) * ring;
    }
    relaxClusterCenters(cx, cy, radii, keys.length);
  }

  const pos = new Float32Array(accounts.length * 3);
  const rand = BlockCustomerGalaxyWorld.galaxyRng(77 + keys.length);
  const clusters: GalaxyCluster[] = keys.map((key, k) => {
    const m = members[k] ?? [];
    const R = radii[k] ?? 0;
    for (const [rank, id] of m.entries()) {
      const r = R * Math.sqrt((rank + 0.5) / m.length);
      const theta = rank * GOLDEN;
      const depth = 0.5 * R * Math.sqrt(Math.max(0, 1 - (r / R) ** 2));
      pos[id * 3] = (cx[k] ?? 0) + r * Math.cos(theta);
      pos[id * 3 + 1] = (cy[k] ?? 0) + r * Math.sin(theta);
      pos[id * 3 + 2] = depth * (rand() * 2 - 1);
    }
    return {
      key,
      label: names[k] ?? key,
      count: m.length,
      revenue: m.reduce((acc, id) => acc + (accounts[id]?.revenue ?? 0), 0),
      x: cx[k] ?? 0,
      y: cy[k] ?? 0,
      radius: R,
      members: m,
    };
  });
  const bound = Math.max(0.1, ...clusters.map((c) => Math.hypot(c.x, c.y) + c.radius));
  return { group, clusters, of, pos, bound };
};

const layoutCache = new WeakMap<object, Map<string, GalaxyLayout>>();
/** The clusters and every account's place under a grouping, worked out once per accounts list. */
export function galaxyLayoutOf(world: GalaxyWorld, group: string): GalaxyLayout {
  const byGroup = layoutCache.get(world.accounts) ?? new Map<string, GalaxyLayout>();
  layoutCache.set(world.accounts, byGroup);
  const key = `${group}:${world.all}`;
  let layout = byGroup.get(key);
  if (layout === undefined) {
    layout = buildLayout(world, group);
    byGroup.set(key, layout);
  }
  return layout;
}
