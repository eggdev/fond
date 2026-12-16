import { Match } from 'effect';

export type TierId = 'front' | 'middle' | 'side' | 'upper';

export type SeatTier = {
  readonly id: TierId;
  readonly name: string;
  readonly price: number;
  readonly color: string;
};

export const TIERS: ReadonlyArray<SeatTier> = [
  { id: 'front', name: 'Front', price: 48, color: '#60a5fa' },
  { id: 'middle', name: 'Middle', price: 36, color: '#6dc894' },
  { id: 'side', name: 'Side', price: 24, color: '#e07a5f' },
  { id: 'upper', name: 'Upper', price: 18, color: '#c4b5fd' },
];

const DEFAULT_TIER: SeatTier = { id: 'front', name: 'Front', price: 48, color: '#60a5fa' };
export const tierOf = (id: TierId): SeatTier => TIERS.find((t) => t.id === id) ?? DEFAULT_TIER;

export const MAX_SEATS = 6;
export const HOLD_MS = 10 * 60 * 1000;
export const FEE = 1.5;

export const cents = (amount: number) => Math.round(amount * 100) / 100;
export const usd = (amount: number) => `$${amount.toFixed(2)}`;
export const usd0 = (amount: number) => `$${Math.round(amount)}`;
export const plural = (count: number, noun: string) =>
  `${count} ${count === 1 ? noun : `${noun}s`}`;

type SeatBase = 'open' | 'sold' | 'hold';

type RowSpec = {
  readonly row: string;
  readonly blocks: readonly [number, number, number];
  readonly gap: number;
  readonly seats: string;
};

const ROWS: ReadonlyArray<RowSpec> = [
  { row: 'A', blocks: [5, 4, 5], gap: 12.79, seats: 'sosssoosoossoo' },
  { row: 'B', blocks: [5, 5, 5], gap: 18.47, seats: 'ooooohoooooooos' },
  { row: 'C', blocks: [6, 5, 6], gap: 24.15, seats: 'hossosoooooosooss' },
  { row: 'D', blocks: [7, 6, 7], gap: 18.82, seats: 'sooooooosssoossososs' },
  { row: 'E', blocks: [8, 7, 8], gap: 13.5, seats: 'ooossooooossossoooosooo' },
  { row: 'F', blocks: [8, 7, 8], gap: 30.18, seats: 'soosssshoosooohoohshhso' },
  { row: 'G', blocks: [9, 8, 9], gap: 24.86, seats: 'hsssooooossssoohooohoosoho' },
  { row: 'H', blocks: [10, 8, 10], gap: 30.54, seats: 'soohooohssooososoooshosohoso' },
  { row: 'I', blocks: [11, 9, 11], gap: 25.2, seats: 'sosoosooosooooooosooooooossoooo' },
  { row: 'J', blocks: [11, 10, 11], gap: 30.88, seats: 'ssosooosoosossooooosooosoosooooh' },
  { row: 'K', blocks: [12, 10, 12], gap: 36.56, seats: 'soososooohssohsoooosooooossssososo' },
  { row: 'L', blocks: [13, 11, 13], gap: 31.25, seats: 'osososoososoosoosossoososososoohosooo' },
];

const WHEELCHAIR: ReadonlySet<string> = new Set(['H11', 'H12', 'H17', 'H18']);
const PITCH = 22;
const CENTRE = { x: 500, y: 20 };

export type Seat = {
  readonly id: string;
  readonly row: string;
  readonly rowIndex: number;
  readonly col: number;
  readonly n: number;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly tier: TierId;
  readonly wheelchair: boolean;
  readonly base: SeatBase;
};

const seatTierFor = (rowIndex: number, block: number): TierId => {
  if (rowIndex >= 8) {
    return 'upper';
  }
  if (block === 1) {
    return rowIndex < 4 ? 'front' : 'middle';
  }
  return 'side';
};

const seatBaseFor = (letter: string): SeatBase => {
  if (letter === 's') {
    return 'sold';
  }
  if (letter === 'h') {
    return 'hold';
  }
  return 'open';
};

const buildSeats = (): ReadonlyArray<Seat> => {
  const out: Seat[] = [];
  for (let rowIndex = 0; rowIndex < ROWS.length; rowIndex++) {
    const spec = ROWS[rowIndex];
    if (spec === undefined) {
      continue;
    }
    const radius = 140 + 26 * rowIndex;
    const count = spec.blocks[0] + spec.blocks[1] + spec.blocks[2];
    let at = -((count - 1) * PITCH + 2 * (spec.gap - PITCH)) / 2;
    let n = 0;
    for (let block = 0; block < spec.blocks.length; block++) {
      const size = spec.blocks[block] ?? 0;
      for (let i = 0; i < size; i++) {
        const angle = at / radius;
        const letter = spec.seats[n] ?? 'o';
        n += 1;
        const id = `${spec.row}${n}`;
        out.push({
          id,
          row: spec.row,
          rowIndex,
          col: n - 1,
          n,
          x: CENTRE.x + radius * Math.sin(angle),
          y: CENTRE.y + radius * Math.cos(angle),
          angle,
          tier: seatTierFor(rowIndex, block),
          wheelchair: WHEELCHAIR.has(id),
          base: seatBaseFor(letter),
        });
        at += PITCH;
      }
      at += spec.gap - PITCH;
    }
  }
  return out;
};

export const SEATS = buildSeats();
export const SEAT_BY_ID: ReadonlyMap<string, Seat> = new Map(SEATS.map((s) => [s.id, s]));
const ROW_SEATS: ReadonlyArray<ReadonlyArray<Seat>> = ROWS.map((spec) =>
  SEATS.filter((s) => s.row === spec.row),
);

export const seatName = (s: Seat) =>
  s.wheelchair ? `Row ${s.row}, wheelchair space ${s.n}` : `Row ${s.row}, seat ${s.n}`;

export const FULL_HALL = { x: 120, y: 24, w: 760, h: 460 } as const;
export const ZOOM_STEP = 1.6;
export const MAX_ZOOM = 4;

export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export const hallView = (zoom: number, cx: number, cy: number) => {
  const w = FULL_HALL.w / zoom;
  const h = FULL_HALL.h / zoom;
  const x = clamp(cx - w / 2, FULL_HALL.x, FULL_HALL.x + FULL_HALL.w - w);
  const y = clamp(cy - h / 2, FULL_HALL.y, FULL_HALL.y + FULL_HALL.h - h);
  return { x, y, w, h };
};

export const hallViewBox = (zoom: number, cx: number, cy: number) => {
  const v = hallView(zoom, cx, cy);
  return `${v.x} ${v.y} ${v.w} ${v.h}`;
};

export const fitTier = (tier: TierId) => {
  const seats = SEATS.filter((s) => s.tier === tier);
  const xs = seats.map((s) => s.x);
  const ys = seats.map((s) => s.y);
  const x0 = Math.min(...xs) - 40;
  const x1 = Math.max(...xs) + 40;
  const y0 = Math.min(...ys) - 40;
  const y1 = Math.max(...ys) + 40;
  return {
    zoom: clamp(Math.min(FULL_HALL.w / (x1 - x0), FULL_HALL.h / (y1 - y0)), 1, MAX_ZOOM),
    cx: (x0 + x1) / 2,
    cy: (y0 + y1) / 2,
  };
};

export const NAV_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];

export const seatNeighbour = (seat: Seat, key: string): Seat => {
  const row = ROW_SEATS[seat.rowIndex] ?? [];
  return Match.value(key).pipe(
    Match.when('ArrowLeft', () => row[Math.max(0, seat.col - 1)] ?? seat),
    Match.when('ArrowRight', () => row[Math.min(row.length - 1, seat.col + 1)] ?? seat),
    Match.when('Home', () => row[0] ?? seat),
    Match.when('End', () => row.at(-1) ?? seat),
    Match.orElse(() => {
      const next = ROW_SEATS[seat.rowIndex + (key === 'ArrowUp' ? -1 : 1)];
      if (next === undefined || next.length === 0) {
        return seat;
      }
      let best = next[0] ?? seat;
      for (const s of next) {
        if (Math.abs(s.angle - seat.angle) < Math.abs(best.angle - seat.angle)) {
          best = s;
        }
      }
      return best;
    }),
  );
};

export const formatMinutes = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
