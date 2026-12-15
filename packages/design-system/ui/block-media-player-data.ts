type MediaCoverArt = 'sun' | 'waves' | 'rings';

export type MediaTrack = {
  readonly id: string;
  readonly title: string;
  readonly album: string;
  readonly seconds: number;
  readonly art: MediaCoverArt;
  readonly from: string;
  readonly to: string;
};

export const MEDIA_START_AT = 48;

export const MEDIA_TRACKS: ReadonlyArray<MediaTrack> = [
  {
    id: 'morning-light',
    title: 'Morning light over Harbour Street',
    album: 'Waiting room set',
    seconds: 222,
    art: 'sun',
    from: 'oklch(0.72 0.13 235)',
    to: 'oklch(0.74 0.16 45)',
  },
  {
    id: 'slow-tide',
    title: 'Slow tide',
    album: 'Waiting room set',
    seconds: 258,
    art: 'waves',
    from: 'oklch(0.62 0.13 260)',
    to: 'oklch(0.78 0.12 200)',
  },
  {
    id: 'five-minutes',
    title: 'Five minutes before opening',
    album: 'Staff briefing, episode 12',
    seconds: 365,
    art: 'rings',
    from: 'oklch(0.7 0.14 300)',
    to: 'oklch(0.74 0.15 350)',
  },
  {
    id: 'breathing-rain',
    title: 'Breathing with the rain',
    album: 'Calm corner',
    seconds: 176,
    art: 'waves',
    from: 'oklch(0.7 0.11 175)',
    to: 'oklch(0.6 0.12 235)',
  },
  {
    id: 'orchard-road',
    title: 'Orchard Road at dusk',
    album: 'Waiting room set',
    seconds: 310,
    art: 'sun',
    from: 'oklch(0.7 0.15 25)',
    to: 'oklch(0.8 0.15 80)',
  },
  {
    id: 'reminder-text',
    title: 'A reminder text that gets a reply',
    album: 'Staff briefing, episode 13',
    seconds: 444,
    art: 'rings',
    from: 'oklch(0.66 0.13 275)',
    to: 'oklch(0.78 0.13 160)',
  },
];

export const MEDIA_TOTAL_SECONDS = MEDIA_TRACKS.reduce((sum, t) => sum + t.seconds, 0);

const FALLBACK_TRACK: MediaTrack = {
  id: 'morning-light',
  title: 'Morning light over Harbour Street',
  album: 'Waiting room set',
  seconds: 222,
  art: 'sun',
  from: 'oklch(0.72 0.13 235)',
  to: 'oklch(0.74 0.16 45)',
};

export const mediaTrackAt = (index: number): MediaTrack =>
  MEDIA_TRACKS[index] ?? MEDIA_TRACKS[0] ?? FALLBACK_TRACK;

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function fmtClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function spokenClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m === 0) {
    return `${rem} seconds`;
  }
  if (rem === 0) {
    return `${m} ${m === 1 ? 'minute' : 'minutes'}`;
  }
  return `${m} ${m === 1 ? 'minute' : 'minutes'} ${rem} seconds`;
}
