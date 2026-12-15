import type { Hue } from '@repo/design-system/ui/block-colors';
import { Match } from 'effect';

type MorphArt = 'bed' | 'studio' | 'pair' | 'lounge' | 'price';

export type MorphRoom = {
  readonly name: string;
  readonly building: string;
  readonly price: number;
  readonly seats: number;
  readonly blurb: string;
  readonly hue: Hue;
  readonly art: MorphArt;
  readonly tall: number;
};

export const MORPH_ROOMS: ReadonlyArray<MorphRoom> = [
  {
    name: 'Treatment room 1',
    building: 'Harbour Street',
    price: 18,
    seats: 2,
    hue: 'sky',
    art: 'bed',
    tall: 1.0833,
    blurb: 'A couch, a sink and a window onto the quay. Booked most mornings by physios.',
  },
  {
    name: 'Quiet consult',
    building: 'Mill Lane',
    price: 14,
    seats: 3,
    hue: 'violet',
    art: 'price',
    tall: 0.4746,
    blurb: 'Two chairs and a low table, with sound proofing for talking therapies.',
  },
  {
    name: 'Movement studio',
    building: 'Northgate',
    price: 26,
    seats: 8,
    hue: 'emerald',
    art: 'studio',
    tall: 1.1659,
    blurb: 'A sprung floor, mats and mirrors for group rehab classes.',
  },
  {
    name: 'Hot desk',
    building: 'Harbour Street',
    price: 6,
    seats: 1,
    hue: 'amber',
    art: 'price',
    tall: 0.4333,
    blurb: 'A desk by the window for writing up notes between visits.',
  },
  {
    name: 'Consult room 2',
    building: 'Orchard Road',
    price: 15,
    seats: 3,
    hue: 'rose',
    art: 'pair',
    tall: 1.1246,
    blurb: 'A bright room with a desk and two chairs, close to reception.',
  },
  {
    name: 'Waiting lounge',
    building: 'The Quay',
    price: 10,
    seats: 12,
    hue: 'sky',
    art: 'lounge',
    tall: 1.1659,
    blurb: 'A lounge for a pop-up clinic day, with its own check-in screen.',
  },
  {
    name: 'Dental bay',
    building: 'Mill Lane',
    price: 32,
    seats: 2,
    hue: 'emerald',
    art: 'price',
    tall: 0.4333,
    blurb: 'A fitted chair and lamp, cleaned and checked between every booking.',
  },
  {
    name: 'Treatment room 3',
    building: 'Northgate',
    price: 18,
    seats: 2,
    hue: 'amber',
    art: 'bed',
    tall: 1.1246,
    blurb: 'The same set-up as room 1, on the ground floor with step-free access.',
  },
  {
    name: 'Group room',
    building: 'Orchard Road',
    price: 22,
    seats: 10,
    hue: 'rose',
    art: 'price',
    tall: 0.5159,
    blurb: 'A circle of chairs for support groups and antenatal classes.',
  },
  {
    name: 'Recovery studio',
    building: 'The Quay',
    price: 24,
    seats: 6,
    hue: 'violet',
    art: 'studio',
    tall: 1.0833,
    blurb: 'A smaller studio with bikes and a balance rail.',
  },
  {
    name: 'Phone booth',
    building: 'Harbour Street',
    price: 4,
    seats: 1,
    hue: 'sky',
    art: 'price',
    tall: 0.4746,
    blurb: 'A booth for video visits, with a ring light and a good microphone.',
  },
  {
    name: 'Family consult',
    building: 'Mill Lane',
    price: 16,
    seats: 5,
    hue: 'emerald',
    art: 'pair',
    tall: 1.1659,
    blurb: 'Room for a parent, a child and a pushchair, with toys in the corner.',
  },
];

export const MORPH_LAYOUTS = [
  { id: 'grid', label: 'Grid' },
  { id: 'masonry', label: 'Masonry' },
  { id: 'list', label: 'List' },
  { id: 'stack', label: 'Stack' },
  { id: 'carousel', label: 'Carousel' },
  { id: 'helix', label: 'Helix' },
] as const;

export const MORPH_DIALOG_HEIGHT = 416;

type MorphPose = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly scale: number;
  readonly rotate: number;
  readonly rotateY: number;
  readonly z: number;
  readonly opacity: number;
  readonly layer: number;
};

export type MorphLayout = {
  readonly poses: ReadonlyArray<MorphPose>;
  readonly height: number;
};

const GAP = 12;
const TEXT_HEIGHT = 62;
const ROW_HEIGHT = 60;
const ROW_GAP = 8;
const STACK = { w: 240, h: 276, top: 16 };
const HELIX = { w: 176, h: 202.4, top: 80, radius: 256 };

export const morphClamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const flat = (x: number, y: number, w: number, h: number, layer = 1): MorphPose => ({
  x,
  y,
  w,
  h,
  scale: 1,
  rotate: 0,
  rotateY: 0,
  z: 0,
  opacity: 1,
  layer,
});

export const morphLayoutIndex = (id: string) =>
  Math.max(
    0,
    MORPH_LAYOUTS.findIndex((l) => l.id === id),
  );

export function morphLayoutOf(id: string, width: number, active: number): MorphLayout {
  const safeWidth = Math.max(240, width);
  const cols = morphClamp(Math.floor((safeWidth + GAP) / (200 + GAP)), 1, 4);
  const n = MORPH_ROOMS.length;
  const mod = (i: number) => (((i - active) % n) + n) % n;

  return Match.value(id).pipe(
    Match.when('masonry', () => {
      const w = (safeWidth - (cols - 1) * GAP) / cols;
      const bottoms = globalThis.Array.from({ length: cols }, () => 0);
      const poses = MORPH_ROOMS.map((room) => {
        let c = 0;
        for (let k = 1; k < cols; k++) {
          if ((bottoms[k] ?? 0) < (bottoms[c] ?? 0) - 0.001) {
            c = k;
          }
        }
        const h = TEXT_HEIGHT + w * room.tall;
        const y = bottoms[c] ?? 0;
        bottoms[c] = y + h + GAP;
        return flat(c * (w + GAP), y, w, h);
      });
      return { poses, height: Math.max(...bottoms) - GAP };
    }),
    Match.when('list', () => {
      const poses = MORPH_ROOMS.map((_, i) =>
        flat(0, i * (ROW_HEIGHT + ROW_GAP), safeWidth, ROW_HEIGHT),
      );
      return { poses, height: n * ROW_HEIGHT + (n - 1) * ROW_GAP };
    }),
    Match.when('stack', () => {
      const cardW = Math.min(STACK.w, safeWidth - 32);
      const left = (safeWidth - cardW) / 2;
      const poses = MORPH_ROOMS.map((_, i) => {
        const d = mod(i);
        return {
          x: left + 8 * d,
          y: STACK.top + 11.2 * d,
          w: cardW,
          h: STACK.h,
          scale: 1 - 0.04 * d,
          rotate: (d % 2 === 1 ? -1 : 1) * 1.5 * d,
          rotateY: 0,
          z: 0,
          opacity: d < 5 ? 1 : 0,
          layer: n - d,
        };
      });
      return { poses, height: 356 };
    }),
    Match.when('carousel', () => {
      const cardW = Math.min(STACK.w, safeWidth - 32);
      const left = (safeWidth - cardW) / 2;
      const poses = MORPH_ROOMS.map((_, i) => {
        const d = i - active;
        return {
          x: left + 187.2 * d,
          y: STACK.top,
          w: cardW,
          h: STACK.h,
          scale: d === 0 ? 1 : 0.86,
          rotate: 0,
          rotateY: 0,
          z: 0,
          opacity: Math.abs(d) <= 2 ? 1 : 0,
          layer: n - Math.abs(d),
        };
      });
      return { poses, height: 308 };
    }),
    Match.when('helix', () => {
      const left = (safeWidth - HELIX.w) / 2;
      const poses = MORPH_ROOMS.map((_, i) => {
        const d = ((((i - active + n / 2) % n) + n) % n) - n / 2;
        const angle = (30 * d * Math.PI) / 180;
        return {
          x: left + HELIX.radius * Math.sin(angle),
          y: HELIX.top + 14.4 * d,
          w: HELIX.w,
          h: HELIX.h,
          scale: 1,
          rotate: 0,
          rotateY: 30 * d,
          z: -HELIX.radius * (1 - Math.cos(angle)),
          opacity: Math.abs(d) <= 3 ? 1 : 0,
          layer: Math.round(100 * (1 + Math.cos(angle))),
        };
      });
      return { poses, height: 394.4 };
    }),
    Match.orElse(() => {
      const w = (safeWidth - (cols - 1) * GAP) / cols;
      const h = w * 1.05;
      const poses = MORPH_ROOMS.map((_, i) =>
        flat((i % cols) * (w + GAP), Math.floor(i / cols) * (h + GAP), w, h),
      );
      const rows = Math.ceil(n / cols);
      return { poses, height: rows * h + (rows - 1) * GAP };
    }),
  );
}

export const morphPriceLine = (room: MorphRoom) => `$${room.price} an hour`;
