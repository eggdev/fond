import { rng } from '@repo/design-system/fixtures/random';
import type { ReplayMoment } from '@repo/design-system/ui/block-line-replay-options';

/** Sample day for BlockLineReplay: people on a booking page every ten minutes, a Thursday. */
const REPLAY_STEPS = 144;

export const replayMoments: ReadonlyArray<ReplayMoment> = [
  {
    at: 43,
    title: 'Reminder texts sent',
    text: "Patients opened tomorrow's reminders and rebooked at once.",
  },
  {
    at: 72,
    title: 'Lunch lull',
    text: 'Front desks paused and fewer people booked by phone link.',
  },
  {
    at: 109,
    title: 'Evening rush',
    text: 'After work, bookings ran well above a usual evening.',
  },
  {
    at: 124,
    title: 'Payment step slowed',
    text: 'Card checks took longer for 20 minutes, and people left.',
  },
];

const g = (x: number, c: number, s: number) => Math.exp(-((x - c) ** 2) / (2 * s * s));

export const replayTypical: ReadonlyArray<number> = globalThis.Array.from(
  { length: REPLAY_STEPS },
  (_, i) => {
    const t = i / 6;
    return Math.round(14 + 172 * g(t, 9.6, 1.75) + 118 * g(t, 13.4, 1.5) + 140 * g(t, 18.7, 1.45));
  },
);

export const replayToday: ReadonlyArray<number> = (() => {
  const rand = rng(2024);
  const out = replayTypical.map((base, i) => {
    const noise = (rand() - 0.5) * 2;
    let v = base * (1 + 0.07 * noise);
    v += 290 * g(i, 43, i < 43 ? 1.8 : 3.6);
    v *= 1 - 0.5 * g(i, 72, 4);
    v += 165 * g(i, 109, 5);
    v *= 1 - 0.93 * g(i, 125, 1.4);
    return Math.max(3, Math.round(v));
  });
  out[0] = 19;
  out[43] = 372;
  out[123] = 34;
  out[124] = 6;
  out[125] = 5;
  out[126] = 9;
  return out;
})();

/** The day the samples start, at midnight. */
export const replayStart = '2026-10-29T00:00';
