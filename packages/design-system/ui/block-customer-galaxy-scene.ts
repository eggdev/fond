import { galaxyLayoutOf } from '@repo/design-system/ui/block-customer-galaxy-layout';
import type { AccountStatus } from '@repo/design-system/ui/block-customer-galaxy-options';
import * as BlockCustomerGalaxyWorld from '@repo/design-system/ui/block-customer-galaxy-world';
import type { GalaxyWorld } from '@repo/design-system/ui/block-customer-galaxy-world';

export type GalaxyCamera = {
  readonly group: string;
  readonly cluster: string;
  readonly account: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly zoom: number;
};

/** One account as drawn: its screen place, size and how strongly it shows. */
export type GalaxyDot = {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly status: AccountStatus;
  readonly alpha: number;
};

const rotate3 = (
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
): readonly [number, number, number] => {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
};

/** How far the camera sits from the cloud, in world units. */
const DEPTH = 22;

type Frame = {
  readonly layout: ReturnType<typeof galaxyLayoutOf>;
  readonly flown: ReturnType<typeof galaxyLayoutOf>['clusters'][number] | undefined;
  readonly scale: number;
  readonly cx: number;
  readonly cy: number;
  readonly vx: number;
  readonly vy: number;
};

/** The camera's frame: how big a world unit is on screen and where the view is centered. */
function frameOf(world: GalaxyWorld, camera: GalaxyCamera, width: number, height: number): Frame {
  const layout = galaxyLayoutOf(world, camera.group);
  const flown = layout.clusters.find((c) => c.key === camera.cluster);
  const fit = Math.min(
    (width * 0.5) / (layout.bound + 0.55),
    (height * 0.5) / (layout.bound + 0.75),
  );
  const flyZoom =
    flown === undefined
      ? 1
      : BlockCustomerGalaxyWorld.clamp(
          (Math.min(width, height) * 0.42) / (flown.radius * fit * 1.1),
          1,
          24,
        );
  return {
    layout,
    flown,
    scale: fit * BlockCustomerGalaxyWorld.clamp(flyZoom * camera.zoom, 0.6, 30),
    cx: width / 2,
    cy: height / 2 + 8,
    vx: flown?.x ?? 0,
    vy: flown?.y ?? 0,
  };
}

/** Every account's screen place, size and depth under the camera. */
function projectAll(world: GalaxyWorld, camera: GalaxyCamera, f: Frame) {
  const n = world.accounts.length;
  const sx = new Float32Array(n);
  const sy = new Float32Array(n);
  const sr = new Float32Array(n);
  const sz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [rx, ry, rz] = rotate3(
      (f.layout.pos[i * 3] ?? 0) - f.vx,
      (f.layout.pos[i * 3 + 1] ?? 0) - f.vy,
      f.layout.pos[i * 3 + 2] ?? 0,
      camera.yaw,
      camera.pitch,
    );
    const k = DEPTH / Math.max(0.5, DEPTH - rz);
    const base = BlockCustomerGalaxyWorld.clamp(
      0.0027 * Math.sqrt(world.accounts[i]?.revenue ?? 0),
      0.014,
      0.13,
    );
    sx[i] = f.cx + rx * f.scale * k;
    sy[i] = f.cy - ry * f.scale * k;
    sz[i] = rz;
    sr[i] = Math.max(0.9, base * f.scale * k);
  }
  return { sx, sy, sr, sz };
}

/** How strongly one account shows: its depth, dimmed outside the flown cluster and behind a picked account. */
function alphaOf(camera: GalaxyCamera, f: Frame, id: number, z: number) {
  const inCluster =
    f.flown === undefined || f.layout.clusters[f.layout.of[id] ?? 0]?.key === f.flown.key;
  const depth =
    0.62 +
    0.38 * BlockCustomerGalaxyWorld.clamp((z / Math.max(0.5, f.layout.bound)) * 1.2 + 0.5, 0, 1);
  let alpha = inCluster ? depth : 0.1;
  if (camera.account >= 0 && id !== camera.account && inCluster) {
    alpha *= 0.55;
  }
  return Math.round(alpha * 1000) / 1000;
}

/** The cluster names, each above its cloud. */
function labelsOf(camera: GalaxyCamera, f: Frame) {
  return f.layout.clusters
    .filter((c) => {
      if (f.layout.clusters.length === 1 && f.flown === undefined) {
        return false;
      }
      return f.flown === undefined || c.key === f.flown.key;
    })
    .map((c) => {
      const [rx, ry] = rotate3(c.x - f.vx, c.y - f.vy, 0, camera.yaw, camera.pitch);
      return {
        key: c.key,
        text: `${c.label} ${c.count}`,
        x: f.cx + rx * f.scale,
        y: f.cy - ry * f.scale - c.radius * f.scale - 12,
      };
    });
}

/**
 * The cloud as one frame of the source's canvas draws it: dots from far to
 * near, each with the shade its depth earns, the ring on the account in
 * focus and the cluster names above their clouds.
 */
export function galaxyScene(
  world: GalaxyWorld,
  camera: GalaxyCamera,
  width: number,
  height: number,
) {
  const f = frameOf(world, camera, width, height);
  const { sx, sy, sr, sz } = projectAll(world, camera, f);
  const order = globalThis.Array.from({ length: world.accounts.length }, (_, i) => i).toSorted(
    (a, b) => (sz[a] ?? 0) - (sz[b] ?? 0),
  );

  const dots: GalaxyDot[] = [];
  for (const id of order) {
    const status = world.accounts[id]?.status;
    const x = sx[id] ?? 0;
    const y = sy[id] ?? 0;
    const r = sr[id] ?? 0;
    if (status === undefined || x < -r || y < -r || x > width + r || y > height + r) {
      continue;
    }
    dots.push({ id, x, y, r, status, alpha: alphaOf(camera, f, id, sz[id] ?? 0) });
  }

  const ring =
    camera.account >= 0
      ? {
          x: sx[camera.account] ?? 0,
          y: sy[camera.account] ?? 0,
          r: (sr[camera.account] ?? 0) + 3.5,
        }
      : null;

  return { dots, ring, labels: labelsOf(camera, f), scale: f.scale, layout: f.layout };
}

/** The account under a point, nearest the viewer first, or -1. */
export function galaxyPick(
  world: GalaxyWorld,
  dots: ReadonlyArray<GalaxyDot>,
  clusterKey: string,
  group: string,
  x: number,
  y: number,
): number {
  const layout = galaxyLayoutOf(world, group);
  for (let k = dots.length - 1; k >= 0; k--) {
    const d = dots[k];
    if (d === undefined) {
      continue;
    }
    const r = Math.max(d.r, 2.5) + 2;
    if (Math.hypot(d.x - x, d.y - y) <= r) {
      if (clusterKey !== '' && layout.clusters[layout.of[d.id] ?? 0]?.key !== clusterKey) {
        continue;
      }
      return d.id;
    }
  }
  return -1;
}

/** The cluster under a point, or an empty key. */
export function galaxyClusterAt(
  world: GalaxyWorld,
  camera: GalaxyCamera,
  width: number,
  height: number,
  x: number,
  y: number,
): string {
  const { layout, scale } = galaxyScene(world, camera, width, height);
  const flown = layout.clusters.find((c) => c.key === camera.cluster);
  const cx = width / 2;
  const cy = height / 2 + 8;
  for (const c of layout.clusters) {
    const [rx, ry] = rotate3(
      c.x - (flown?.x ?? 0),
      c.y - (flown?.y ?? 0),
      0,
      camera.yaw,
      camera.pitch,
    );
    if (Math.hypot(cx + rx * scale - x, cy - ry * scale - y) <= c.radius * scale) {
      return c.key;
    }
  }
  return '';
}

/**
 * The same frame as a few SVG paths for hosts with no canvas: dots of one
 * health and one shade share a path, so painting is a few dozen nodes.
 */
export function buildGalaxyScene(
  world: GalaxyWorld,
  camera: GalaxyCamera,
  width: number,
  height: number,
  colors: Readonly<globalThis.Record<AccountStatus, string>>,
) {
  const { dots, ring, labels } = galaxyScene(world, camera, width, height);
  const groups = new Map<string, { status: AccountStatus; alpha: number; d: string[] }>();
  for (const dot of dots) {
    const alpha = Math.round(dot.alpha * 12) / 12;
    const key = `${dot.status}-${alpha}`;
    let g = groups.get(key);
    if (g === undefined) {
      g = { status: dot.status, alpha, d: [] };
      groups.set(key, g);
    }
    const r = dot.r.toFixed(1);
    g.d.push(
      `M${(dot.x - dot.r).toFixed(1)} ${dot.y.toFixed(1)}a${r} ${r} 0 1 0 ${(dot.r * 2).toFixed(1)} 0a${r} ${r} 0 1 0 ${(-dot.r * 2).toFixed(1)} 0`,
    );
  }
  const layers = [...groups.entries()].map(([key, g]) => ({
    key,
    d: g.d.join(''),
    color: colors[g.status],
    opacity: g.alpha,
  }));
  return { layers, labels, focusRing: ring, statuses: BlockCustomerGalaxyWorld.STATUSES };
}
