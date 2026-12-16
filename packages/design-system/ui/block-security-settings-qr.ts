export type QrGrid = ReadonlyArray<ReadonlyArray<boolean>>;

const BLOCKS: ReadonlyArray<{
  readonly ec: number;
  readonly groups: ReadonlyArray<readonly [number, number]>;
}> = [
  { ec: 10, groups: [[1, 16]] },
  { ec: 16, groups: [[1, 28]] },
  { ec: 26, groups: [[1, 44]] },
  { ec: 18, groups: [[2, 32]] },
  { ec: 24, groups: [[2, 43]] },
  { ec: 16, groups: [[4, 27]] },
  { ec: 18, groups: [[4, 31]] },
  {
    ec: 22,
    groups: [
      [2, 38],
      [2, 39],
    ],
  },
  {
    ec: 22,
    groups: [
      [3, 36],
      [2, 37],
    ],
  },
  {
    ec: 26,
    groups: [
      [4, 43],
      [1, 44],
    ],
  },
];
const ALIGNMENT: ReadonlyArray<ReadonlyArray<number>> = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

const QR_MAX_BYTES = 213;

const dataCodewords = (version: number) => {
  let total = 0;
  for (const [count, size] of BLOCKS[version - 1]?.groups ?? []) {
    total += count * size;
  }
  return total;
};
const countBits = (version: number) => (version >= 10 ? 16 : 8);

const EXP = globalThis.Array.from({ length: 512 }, () => 0);
const LOG = globalThis.Array.from({ length: 256 }, () => 0);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x1_00) {
      x ^= 0x1_1d;
    }
  }
  for (let i = 255; i < 512; i++) {
    EXP[i] = EXP[i - 255] ?? 0;
  }
}
const mul = (a: number, b: number) =>
  a === 0 || b === 0 ? 0 : (EXP[(LOG[a] ?? 0) + (LOG[b] ?? 0)] ?? 0);

const generator = (degree: number) => {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = globalThis.Array.from({ length: poly.length + 1 }, () => 0);
    for (let j = 0; j < poly.length; j++) {
      const coef = poly[j] ?? 0;
      next[j] = (next[j] ?? 0) ^ coef;
      next[j + 1] = (next[j + 1] ?? 0) ^ mul(coef, EXP[i] ?? 0);
    }
    poly = next;
  }
  return poly;
};

const remainder = (data: ReadonlyArray<number>, degree: number) => {
  const gen = generator(degree);
  const rem = globalThis.Array.from({ length: degree }, () => 0);
  for (const byte of data) {
    const factor = byte ^ (rem.shift() ?? 0);
    rem.push(0);
    for (let i = 0; i < degree; i++) {
      rem[i] = (rem[i] ?? 0) ^ mul(gen[i + 1] ?? 0, factor);
    }
  }
  return rem;
};

const buildCodewords = (bytes: ReadonlyArray<number>, version: number) => {
  const capacity = dataCodewords(version);
  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) {
      bits.push((value >>> i) & 1);
    }
  };
  push(0b0100, 4);
  push(bytes.length, countBits(version));
  for (const b of bytes) {
    push(b, 8);
  }
  push(0, Math.min(4, capacity * 8 - bits.length));
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(Number.parseInt(bits.slice(i, i + 8).join(''), 2));
  }
  for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) {
    data.push(pad);
  }
  const blockSpec = BLOCKS[version - 1] ?? { ec: 10, groups: [[1, 16]] as const };
  const dataBlocks: number[][] = [];
  let at = 0;
  for (const [count, size] of blockSpec.groups) {
    for (let i = 0; i < count; i++) {
      dataBlocks.push(data.slice(at, at + size));
      at += size;
    }
  }
  const ecBlocks = dataBlocks.map((block) => remainder(block, blockSpec.ec));
  const out: number[] = [];
  const longest = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < longest; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) {
        out.push(block[i] ?? 0);
      }
    }
  }
  for (let i = 0; i < blockSpec.ec; i++) {
    for (const block of ecBlocks) {
      out.push(block[i] ?? 0);
    }
  }
  return out;
};

const MASKS: ReadonlyArray<(x: number, y: number) => boolean> = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

const formatBits = (mask: number) => {
  const data = (0b00 << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x5_37);
  }
  return ((data << 10) | rem) ^ 0x54_12;
};

const versionBits = (version: number) => {
  let rem = version;
  for (let i = 0; i < 12; i++) {
    rem = (rem << 1) ^ ((rem >>> 11) * 0x1f_25);
  }
  return (version << 12) | rem;
};

const penalty = (grid: ReadonlyArray<ReadonlyArray<boolean>>) => {
  const n = grid.length;
  let score = 0;
  const runs = (line: ReadonlyArray<boolean>) => {
    let run = 1;
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === line[i - 1]) {
        run++;
      } else {
        if (run >= 5) {
          score += run - 2;
        }
        run = 1;
      }
    }
  };
  const finderLike = (line: ReadonlyArray<boolean>) => {
    const a = [true, false, true, true, true, false, true, false, false, false, false];
    const b = [false, false, false, false, true, false, true, true, true, false, true];
    for (let i = 0; i + 11 <= line.length; i++) {
      if (a.every((v, k) => line[i + k] === v)) {
        score += 40;
      }
      if (b.every((v, k) => line[i + k] === v)) {
        score += 40;
      }
    }
  };
  for (let y = 0; y < n; y++) {
    const row = grid[y] ?? [];
    runs(row);
    finderLike(row);
  }
  for (let x = 0; x < n; x++) {
    const column = grid.map((row) => row[x] ?? false);
    runs(column);
    finderLike(column);
  }
  for (let y = 0; y < n - 1; y++) {
    for (let x = 0; x < n - 1; x++) {
      const c = grid[y]?.[x];
      if (c === grid[y]?.[x + 1] && c === grid[y + 1]?.[x] && c === grid[y + 1]?.[x + 1]) {
        score += 3;
      }
    }
  }
  let dark = 0;
  for (const row of grid) {
    dark += row.filter(Boolean).length;
  }
  score += (Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1) * 10;
  return score;
};

const setCell = (grid: boolean[][], y: number, x: number, val: boolean) => {
  const row = grid[y];
  if (row !== undefined) {
    row[x] = val;
  }
};

const placeDataAndFormat = (
  base: QrGrid,
  reserved: QrGrid,
  bits: ReadonlyArray<boolean>,
  size: number,
  mask: number,
): QrGrid => {
  const grid = base.map((row) => [...row]);
  let k = 0;
  const maskFn = MASKS[mask] ?? (() => false);
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) {
      right = 5;
    }
    for (let v = 0; v < size; v++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = (right + 1) & 2 ? v : size - 1 - v;
        if (!reserved[y]?.[x]) {
          setCell(grid, y, x, (bits[k++] ?? false) !== maskFn(x, y));
        }
      }
    }
  }
  const format = formatBits(mask);
  const f = (i: number) => ((format >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) {
    setCell(grid, i, 8, f(i));
  }
  setCell(grid, 7, 8, f(6));
  setCell(grid, 8, 8, f(7));
  setCell(grid, 8, 7, f(8));
  for (let i = 9; i < 15; i++) {
    setCell(grid, 8, 14 - i, f(i));
  }
  for (let i = 0; i < 8; i++) {
    setCell(grid, 8, size - 1 - i, f(i));
  }
  for (let i = 8; i < 15; i++) {
    setCell(grid, size - 15 + i, 8, f(i));
  }
  setCell(grid, size - 8, 8, true);
  return grid;
};

const bestMaskedGrid = (
  base: QrGrid,
  reserved: QrGrid,
  codewords: ReadonlyArray<number>,
  size: number,
): QrGrid => {
  const bits: boolean[] = [];
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) {
      bits.push(((cw >>> i) & 1) === 1);
    }
  }
  let best: QrGrid = placeDataAndFormat(base, reserved, bits, size, 0);
  let bestScore = penalty(best);
  for (let mask = 1; mask < 8; mask++) {
    const candidate = placeDataAndFormat(base, reserved, bits, size, mask);
    const score = penalty(candidate);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
};

const buildMatrix = (codewords: ReadonlyArray<number>, version: number): QrGrid => {
  const size = 17 + 4 * version;
  const base = globalThis.Array.from({ length: size }, () =>
    globalThis.Array.from({ length: size }, () => false),
  );
  const reserved = globalThis.Array.from({ length: size }, () =>
    globalThis.Array.from({ length: size }, () => false),
  );
  const put = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) {
      return;
    }
    const baseRow = base[y];
    const resRow = reserved[y];
    if (baseRow !== undefined && resRow !== undefined) {
      baseRow[x] = dark;
      resRow[x] = true;
    }
  };
  const finder = (ox: number, oy: number) => {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const ring = dx === 0 || dx === 6 || dy === 0 || dy === 6;
        const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
        put(ox + dx, oy + dy, dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6 && (ring || core));
      }
    }
  };
  finder(0, 0);
  finder(size - 7, 0);
  finder(0, size - 7);
  for (let i = 8; i < size - 8; i++) {
    put(i, 6, i % 2 === 0);
    put(6, i, i % 2 === 0);
  }
  const centers = ALIGNMENT[version - 1] ?? [];
  for (const cy of centers) {
    for (const cx of centers) {
      const onFinder =
        (cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6);
      if (onFinder) {
        continue;
      }
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          put(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    put(8, i, false);
    put(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    put(size - 1 - i, 8, false);
    put(8, size - 1 - i, false);
  }
  put(8, size - 8, true);
  if (version >= 7) {
    const vbits = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const dark = ((vbits >>> i) & 1) === 1;
      put(size - 11 + (i % 3), Math.floor(i / 3), dark);
      put(Math.floor(i / 3), size - 11 + (i % 3), dark);
    }
  }
  return bestMaskedGrid(base, reserved, codewords, size);
};

/** Encodes `text` (as UTF-8 bytes) at error correction level M in the smallest version that fits. */
export const qrEncode = (text: string): QrGrid => {
  const bytes = [...new TextEncoder().encode(text)];
  for (let version = 1; version <= 10; version++) {
    const needed = 4 + countBits(version) + bytes.length * 8;
    if (needed <= dataCodewords(version) * 8) {
      return buildMatrix(buildCodewords(bytes, version), version);
    }
  }
  throw new Error(
    `qrEncode: ${bytes.length} bytes do not fit in version 10 (limit ${QR_MAX_BYTES})`,
  );
};
