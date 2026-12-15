type Pt = readonly [number, number];

const LAND: ReadonlyArray<ReadonlyArray<Pt>> = [
  [
    [-168, 65.5],
    [-156, 71.3],
    [-128, 70.2],
    [-96, 68.5],
    [-90, 68.5],
    [-92, 57],
    [-79.5, 51.5],
    [-77, 58],
    [-65, 60.3],
    [-56, 51.5],
    [-66, 44.5],
    [-74, 40.5],
    [-81, 31.5],
    [-80, 25.2],
    [-85, 29.7],
    [-97, 27.8],
    [-96, 19],
    [-90.5, 21],
    [-84, 15.8],
    [-78, 7.3],
    [-85.7, 10],
    [-97, 15.8],
    [-105.5, 23],
    [-114.8, 31.8],
    [-122.5, 37.5],
    [-124.7, 48.4],
    [-137, 58.5],
    [-152, 58],
    [-166, 61.5],
  ],
  [
    [-73, 78],
    [-30, 83.5],
    [-18, 76],
    [-32, 68],
    [-45, 60],
    [-56, 71],
  ],
  [
    [-77.3, 8.5],
    [-62, 10.5],
    [-50, 1.5],
    [-35, -5.5],
    [-39.2, -17.8],
    [-48.5, -28.5],
    [-57.5, -35],
    [-67.5, -46.5],
    [-71, -54],
    [-75, -48],
    [-70.5, -23],
    [-81, -5],
    [-78.5, 2.5],
  ],
  [
    [-9, 43.2],
    [-1.5, 48.7],
    [7, 53.5],
    [10.5, 57.6],
    [18, 54.8],
    [28, 59.8],
    [18.5, 60],
    [5.5, 59.5],
    [14, 67.5],
    [31, 70.3],
    [60, 69],
    [87, 75],
    [112, 76],
    [140, 72.5],
    [178, 64.5],
    [162, 56],
    [156, 51],
    [140, 48.5],
    [129.5, 36],
    [122, 30],
    [113, 22],
    [109, 11.5],
    [103.5, 1.5],
    [97.7, 16.5],
    [87, 21.5],
    [77.5, 8.1],
    [67, 24.7],
    [56.5, 27],
    [48, 29.5],
    [58.7, 23.5],
    [43.3, 12.7],
    [34.8, 29.5],
    [27.5, 37],
    [19.5, 41.8],
    [12.3, 41.5],
    [3.2, 43.3],
    [-5.5, 36],
    [-9, 37],
  ],
  [
    [-17, 21],
    [-10, 30],
    [3, 36.8],
    [20, 32.2],
    [34, 31.2],
    [38.5, 18],
    [51.2, 11.8],
    [41.5, -2],
    [40.5, -15],
    [33, -26],
    [20, -34.8],
    [14.5, -22.5],
    [12.2, -6],
    [6, 4.3],
    [-7.5, 4.4],
    [-17.5, 14.7],
  ],
  [
    [44, -25],
    [49, -22],
    [50.5, -15.5],
    [44, -17],
  ],
  [
    [-5.7, 50],
    [1.7, 52.8],
    [-2, 57.5],
    [-6, 57],
    [-4.5, 53.3],
  ],
  [
    [130.9, 34],
    [140, 35],
    [141.5, 41],
    [137, 37],
  ],
  [
    [95.3, 5.5],
    [106, -3],
    [101, -3],
    [95.5, 3.5],
  ],
  [
    [113.5, -22],
    [115, -34],
    [135, -34.5],
    [150, -37.3],
    [153.5, -28.5],
    [146, -19],
    [142.5, -10.7],
    [136, -12],
    [125, -14.5],
  ],
  [
    [172.7, -34.4],
    [178.5, -37.7],
    [173, -43.7],
    [166.5, -46],
    [170.5, -42.5],
  ],
];

const inside = (lon: number, lat: number, poly: ReadonlyArray<Pt>) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i] ?? [0, 0];
    const [xj, yj] = poly[j] ?? [0, 0];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      hit = !hit;
    }
  }
  return hit;
};

const isLand = (lon: number, lat: number) =>
  lat < -68 || LAND.some((poly) => inside(lon, lat, poly));

export type Vec3 = readonly [number, number, number];

export const unit = (lon: number, lat: number): Vec3 => {
  const la = (lat * Math.PI) / 180;
  const lo = (lon * Math.PI) / 180;
  return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
};

export const rotate = (x: number, y: number, z: number, yaw: number, pitch: number): Vec3 => {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
};

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const circlePath = (x: number, y: number, r: number) =>
  `M ${(x - r).toFixed(1)},${y.toFixed(1)} a ${r.toFixed(1)},${r.toFixed(1)} 0 1,0 ${(r * 2).toFixed(1)},0 a ${r.toFixed(1)},${r.toFixed(1)} 0 1,0 ${(-r * 2).toFixed(1)},0`;

export const slerp = (a: Vec3, b: Vec3, s: number): Vec3 => {
  const dot = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1);
  const w = Math.acos(dot);
  if (w < 1e-4) {
    return a;
  }
  const sa = Math.sin((1 - s) * w) / Math.sin(w);
  const sb = Math.sin(s * w) / Math.sin(w);
  return [a[0] * sa + b[0] * sb, a[1] * sa + b[1] * sb, a[2] * sa + b[2] * sb];
};

export const LAND_DOTS: ReadonlyArray<Vec3> = (() => {
  const out: Vec3[] = [];
  const step = 4.2;
  for (let lat = -84; lat < 86; lat += step) {
    const cos = Math.cos((lat * Math.PI) / 180);
    const count = Math.max(1, Math.round(360 / (step / Math.max(cos, 0.08))));
    for (let k = 0; k < count; k++) {
      const lon = -180 + ((k + 0.5) * 360) / count;
      if (lat < -68 && (k + Math.round(lat / step)) % 2 !== 0) {
        continue;
      }
      if (isLand(lon, lat)) {
        out.push(unit(lon, lat));
      }
    }
  }
  return out;
})();
